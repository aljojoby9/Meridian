# Meridian

Meridian is a cinema booking app that shows the view from a seat before you buy it. Pick a show, look around the hall in first person, hold a seat, and check out.

The hall, the seat camera, and the side-by-side VR pair are rendered with Three.js. The rest of the interface is a Next.js app: listings, a 2D seat map, holds, Stripe checkout, tickets, and a small admin.

## Features

- Browse cinemas and upcoming shows.
- Open a first-person view from any seat, with distance, offset, and field-of-view readouts.
- Match a seat with Aperture: Closer, Balanced, or Wider, then preview the best open seat.
- Hold seats for 10 minutes with PostgreSQL row locks so two people cannot book the same seat.
- Pay with Stripe Checkout. A verified webhook confirms the booking and issues QR tickets.
- Create an account or sign in with a demo account. Admins can review halls, schedule shows, and see bookings and occupancy.
- Showtimes are shown in each cinema's own timezone.

## Stack

- **Frontend:** Next.js 15 (App Router), React 19, TypeScript, Tailwind CSS
- **3D:** `three` (`WebGLRenderer`). React Three Fiber and Drei are not used.
- **API:** Next.js route handlers and server actions, with Zod on write endpoints
- **Data:** PostgreSQL and Prisma
- **Auth:** Auth.js / NextAuth v5, credentials, JWT sessions, role checks
- **Payments:** Stripe Checkout and signed webhooks
- **Seat updates:** 4-second polling. The provider can be swapped for Supabase Realtime later.

## Prerequisites

- Node.js 20 or newer
- PostgreSQL 16 (Docker is the easy way; a local install works too)
- Stripe test keys, when you want to complete a payment

## Run everything with Docker

The quickest way to try the app. Compose starts PostgreSQL and the Next.js app together. You only need Docker.

```bash
cp .env.example .env        # PowerShell: Copy-Item .env.example .env
docker compose up -d --build
```

Open [http://localhost:3001](http://localhost:3001). On start the app container creates the tables, loads the demo data, and runs the dev server. The first build takes a few minutes.

- Different port (for example if 3001 is busy): `APP_PORT=3002 docker compose up -d --build` (PowerShell: `$env:APP_PORT=3002; docker compose up -d --build`), then open that port.
- Follow logs: `docker compose logs -f app`
- Stop: `docker compose down`. Add `-v` to also delete the database volume.
- Compose sets `DATABASE_URL` to the `postgres` service for you; the value in `.env` is only used when you run the app outside Docker.
- The container runs the dev server and has no source bind mount, so rebuild after code changes: `docker compose up -d --build`.
- A `sweeper` container runs the [expiry sweep](#scheduled-sweep) every 2 minutes. Follow it with `docker compose logs -f sweeper`. Change the interval with `SWEEP_INTERVAL_SECONDS`. Compose gives the app and the sweeper a shared local secret unless you set `CRON_SECRET` in `.env`.

To run only the database in Docker and the app on your machine, follow the steps below.

## Run with PostgreSQL (app on your machine)

The app keeps cinemas, shows, seats, holds, and bookings in PostgreSQL. Prisma connects with `DATABASE_URL`.

### 1. Install dependencies

```bash
npm install
```

### 2. Start PostgreSQL

**Docker (recommended)**

From the project folder:

```bash
docker compose up -d postgres
```

That starts only Postgres 16 (plain `docker compose up -d` would also start the app and the sweeper in containers) and creates:

| | |
| --- | --- |
| Host | `127.0.0.1` |
| Port | `5432` |
| User | `meridian` |
| Password | `meridian` |
| Database | `meridian` |

Check that it is up:

```bash
docker compose ps
```

Stop it later with `docker compose down`. Add `-v` only if you also want to delete the data volume.

**PostgreSQL already installed**

Create the same user and database (psql, pgAdmin, or any client):

```sql
CREATE USER meridian WITH PASSWORD 'meridian';
CREATE DATABASE meridian OWNER meridian;
```

If port 5432 is already taken, use another port and put that port in `DATABASE_URL`.

### 3. Point the app at the database

```bash
cp .env.example .env
```

On Windows PowerShell:

```powershell
Copy-Item .env.example .env
```

`.env.example` already has the Docker connection string:

```text
DATABASE_URL="postgresql://meridian:meridian@127.0.0.1:5432/meridian?schema=public&sslmode=disable"
```

Use `127.0.0.1`, not `localhost`, on Windows. `localhost` can resolve to IPv6 first, and a server listening on IPv4 will refuse the connection.

Set `AUTH_SECRET` (`openssl rand -base64 32`). Stripe keys can wait; checkout stays in demo mode until all three are real. The dev server uses port 3001, which `.env.example` already sets for `AUTH_URL` and `NEXT_PUBLIC_APP_URL`.

### 4. Create the tables and seed demo data

```bash
npm run db:push
npm run db:seed
```

`db:push` applies `prisma/schema.prisma`. `db:seed` loads a demo cinema, shows, seats, and the two login accounts below.

### 5. Start the app

```bash
npm run dev
```

Open [http://localhost:3001](http://localhost:3001). A seeded show is at `/shows/seed-show-1`.

If Prisma says it cannot reach the database, confirm Postgres is running and that `DATABASE_URL` matches the user, password, host, port, and database name.

## Accounts

Anyone can create a guest account at `/signup`. Emails are stored in lower case, so sign-in ignores letter case. Sign-up is rate-limited per IP (5 attempts per 10 minutes).

### Demo accounts

These come from `.env.example`. Change them before any shared deployment.

| Role | Email | Password |
| --- | --- | --- |
| Admin | `admin@meridian.local` | `Admin123!ChangeMe` |
| Guest | `user@meridian.local` | `User123!ChangeMe` |

## Product

### Seat view

`/shows/[showId]` loads the hall and renders the 2D seat map beside the Three.js view (`src/modules/seat-preview/ui/hall-view.ts`). Choosing a seat flies the camera from the overview to that seat’s eye position and looks at the centre of the screen. The flight stays inside the hall and does not roll. Clearing the seat returns to the centreline overview.

Metrics in `src/modules/seat-preview/domain/metrics.ts` report distance to the screen, horizontal field of view, horizontal offset, and a label such as Up Close, Sweet Spot, Full Picture, Rear View, or Side View.

The screen plays the show trailer when `trailerUrl` loads, and otherwise shows a generated title card. Seats are instanced meshes. Spatial preview draws a real side-by-side stereo pair. On a headset, the same control requests a WebXR session.

### Aperture

Aperture ranks open seats from the same geometry as the preview. On a show, choose **Closer**, **Balanced**, or **Wider**. The best matches are marked on the seat map, and **Preview best** flies the camera to the top match. Scoring lives in `src/modules/seat-preview/domain/aperture.ts`.

### Holds

`POST /api/shows/:showId/hold` requires a signed-in user, validates the body, rate-limits the caller, and runs the `HoldSeats` use case (`src/modules/seating/application/use-cases.ts`). The row-locked claim is in `src/modules/seating/infrastructure/prisma-seat-hold.repository.ts`.

Inside one transaction the hold:

1. Locks the requested rows, and this user’s other holds for the show, with `SELECT … FOR UPDATE` in a fixed order.
2. Expires stale holds on those seats.
3. Rejects seats that are not available to this user.
4. Releases this user’s previous hold on the show.
5. Marks the seats `HELD` for `SEAT_HOLD_MINUTES` (default 10), stores a `holdToken`, and increments `version`.

One of two concurrent requests for the same seat succeeds. The other receives `409` and can refresh and retry. Leaving the page does not release the hold. `POST /api/shows/:showId/release` does. Expired holds are cleared the next time a hold or seat read runs, and by the scheduled sweep below.

When checkout sends the customer to Stripe, the hold is extended to cover the whole payment window: the 31 minutes the Checkout Session stays open plus 5 minutes of grace for the webhook. A slow payer can never pay for seats whose hold already lapsed.

### Scheduled sweep

`GET` or `POST /api/cron/expire-reservations` with `Authorization: Bearer $CRON_SECRET` releases lapsed holds across every show and marks `PENDING_PAYMENT` bookings whose payment window has passed as `EXPIRED`. It answers `503` while `CRON_SECRET` is unset and `401` for a wrong token.

How it gets scheduled:

| Where the app runs | What calls the sweep |
| --- | --- |
| Docker Compose | The `sweeper` service, every `SWEEP_INTERVAL_SECONDS` (default 120). Nothing to set up. |
| `npm run dev` on your machine | Add `CRON_SECRET` to `.env`, restart the dev server, then keep `npm run cron:expire -- --every 120` running in a second terminal. |
| A server with cron | `*/2 * * * * curl -fsS -X POST -H "Authorization: Bearer $CRON_SECRET" https://<domain>/api/cron/expire-reservations` |
| A host with scheduled jobs | Point its scheduler at the same URL with the same header, every few minutes. |

`npm run cron:expire` without `--every` runs one sweep and exits non-zero on failure, so it also works as a scheduled command.

### Checkout and tickets

`POST /api/checkout` checks the active hold and creates a pending booking. When all three Stripe values are real, it creates a Stripe Checkout Session whose metadata includes `bookingId`, `showId`, `userId`, and `holdToken`. While any value is still a placeholder, it confirms locally in **demo mode** so the whole flow can be exercised without keys. Production fails closed (503) unless `ALLOW_DEMO_CHECKOUT=true` is set explicitly, so placeholder keys can never hand out free tickets.

`GET /api/checkout` reports which mode is active and which variables are still placeholders (never the values themselves).

`POST /api/webhooks/stripe` verifies `STRIPE_WEBHOOK_SECRET`. On `checkout.session.completed` with `payment_status=paid`, confirmation is idempotent: seats become `BOOKED`, tickets are created with QR payloads, and the payment row is stored. As a safety net, `/checkout/success?...&session_id=...` also verifies a paid session directly if the webhook has not arrived (or was not configured), so a paid customer always gets tickets.

### Admin

`/admin` is limited to the admin and operator roles. It lists halls, creates shows (which generates `ShowSeat` inventory), and shows bookings and occupancy.

The start time you enter when creating a show is read in the hall's cinema timezone. The form explains what is wrong instead of failing silently. It rejects start times in the past, prices over $1,000 (usually a typo), and halls without bookable seats. It also rejects a show that overlaps another one in the same hall, counting the movie's runtime plus 15 minutes of cleaning.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Next.js dev server on port 3001 |
| `npm run build` | Production build |
| `npm test` | Vitest |
| `npm run typecheck` | `tsc --noEmit` |
| `npm run stripe:setup` | Interactive Stripe key wizard + live-mode verification |
| `npm run stripe:status` | Print Stripe mode + which values are still placeholders |
| `npm run db:push` | Apply `prisma/schema.prisma` to the database |
| `npm run db:seed` | Seed the demo cinema, shows, and accounts |
| `npm run db:studio` | Open Prisma Studio |
| `npm run cron:expire` | Run the hold and booking expiry sweep once against the running app |

## Adding your Stripe values

The app ships with placeholders (`sk_test_...`, `pk_test_...`, `whsec_...`), which means checkout runs in **demo mode**. Switch to real Stripe Checkout with the wizard:

```bash
npm run stripe:setup    # interactive: paste the 3 values, it writes .env and verifies
npm run stripe:status   # read-only: print current mode and what's still missing
```

`stripe:setup` validates each value locally (real `sk_test_…` / `pk_test_…` / `whsec_…` shapes), rewrites `.env` in place, then polls `GET /api/checkout` until the app reports `"mode":"live"`. It never prints your secrets back. If the dev server isn't running, it tells you to start it and re-check with `npm run stripe:status`.

Step by step (what the wizard does for you):

1. **Keys**: In the [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys), switch to **Test mode** and copy the **Publishable key** (`pk_test_...`) and **Secret key** (`sk_test_...`).
2. **Webhook secret**: Install the [Stripe CLI](https://docs.stripe.com/stripe-cli), run `stripe login`, then:
   ```bash
   stripe listen --forward-to localhost:3001/api/webhooks/stripe
   ```
   Copy the **webhook signing secret** (`whsec_...`) from that output.
3. **Verify**: Run `npm run stripe:setup` (or paste all three values into `.env` and run `npm run stripe:status`). Then run `curl http://localhost:3001/api/checkout` — you want `"mode":"live"` and `"missing":[]`.
4. **Restart the dev server** (`npm run dev`) so Next.js reloads `.env`.

Use test card `4242 4242 4242 4242` with any future expiry/CVC when trying a payment. For deployment, point the webhook at `https://<domain>/api/webhooks/stripe` and use live-mode keys only when you are ready to take real payments.

## Tests

```bash
npm test
```

- `tests/seat-pov.test.ts` locks the camera path, glance limits, and VR head pose.
- `tests/show-visuals.test.ts` checks hall and seat-map contrast.
- `tests/metrics.test.ts` checks the seat readout math.
- `tests/aperture.test.ts` checks the matcher.
- `tests/seat-lock.test.ts` records the row-lock contract. It does not connect to a database.
- `tests/application/` tests the use cases (holds, checkout, payment confirmation, expiry, sign-in, show scheduling) with in-memory fakes, with no database or Stripe.
- `tests/time-and-identity.test.ts` checks cinema-timezone formatting and parsing, safe redirects, and sign-up.
- `tests/architecture.test.ts` enforces the hexagonal layering described in `ARCHITECTURE.md`.

## Deployment

- Deploy the Next.js app and set every variable from `.env.example`. Use managed PostgreSQL. Apply the schema with `prisma db push` or `prisma migrate deploy` once migrations exist.
- Point the Stripe webhook at `https://<domain>/api/webhooks/stripe` for `checkout.session.completed`.
- Set `AUTH_URL` and `NEXT_PUBLIC_APP_URL` to the public origin, and use a long random `AUTH_SECRET`.
- Replace the in-memory rate limiter with Redis or Upstash before running more than one instance. Row locks in PostgreSQL stay the source of truth for seat claims.
- Set `CRON_SECRET` and schedule `/api/cron/expire-reservations` every few minutes (see [Scheduled sweep](#scheduled-sweep)).

## Security

- Write endpoints validate input with Zod.
- Holds, checkout, bookings, and admin routes require auth. Admin routes also check the role.
- Hold and checkout routes are rate-limited in memory for the demo.
- Stripe webhooks are signature-checked, and confirmation is idempotent.
- The client does not decide price, availability, or whether a booking is paid.

The hexagonal module layout, dependency rules, and request flows are in [`ARCHITECTURE.md`](./ARCHITECTURE.md).
