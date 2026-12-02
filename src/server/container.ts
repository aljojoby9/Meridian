/**
 * Composition root. The only place that knows which adapter implements which
 * port. Routes, pages, and server actions get use cases from here; modules
 * never import this file. Sign-in is wired in ./auth.ts so the Edge
 * middleware bundle stays small; sign-up is wired here.
 */
import { prisma } from "@/shared/server/db";
import { serverEnv } from "@/shared/server/env";
import { cryptoIdGenerator, systemClock } from "@/shared/server/system";

import { ExpireStaleHolds, ExtendHold, GetActiveHold, GetShowInventory, HoldSeats, ReleaseHold } from "@/modules/seating/application/use-cases";
import { PrismaSeatHoldRepository } from "@/modules/seating/infrastructure/prisma-seat-hold.repository";
import { PrismaShowInventoryReader } from "@/modules/seating/infrastructure/prisma-show-inventory.reader";
import { cryptoHoldTokenGenerator } from "@/modules/seating/infrastructure/crypto-hold-token.generator";

import { ConfirmPaidBooking } from "@/modules/booking/application/confirm-paid-booking";
import { StartCheckout } from "@/modules/booking/application/start-checkout";
import { HandlePaymentEvent } from "@/modules/booking/application/handle-payment-event";
import { ExpireAbandonedBookings } from "@/modules/booking/application/expire-abandoned-bookings";
import { GetPaymentStatus, ReconcilePaidCheckout } from "@/modules/booking/application/reconcile-paid-checkout";
import { PrismaBookingRepository, PrismaBookingUnitOfWork, PrismaShowLookup } from "@/modules/booking/infrastructure/prisma-booking.repository";
import { PrismaBookingQueries } from "@/modules/booking/infrastructure/prisma-booking.queries";
import { StripePaymentGateway } from "@/modules/booking/infrastructure/stripe/stripe-payment-gateway";
import { StripeWebhookVerifier } from "@/modules/booking/infrastructure/stripe/stripe-webhook";
import { qrcodeTicketRenderer } from "@/modules/booking/infrastructure/qrcode-ticket-renderer";

import { PrismaCatalogQueries } from "@/modules/catalog/infrastructure/prisma-catalog.queries";

import { CreateShow } from "@/modules/admin/application/create-show";
import { PrismaAdminQueries } from "@/modules/admin/infrastructure/prisma-admin.queries";
import { PrismaShowScheduler } from "@/modules/admin/infrastructure/prisma-show-scheduler";

import { RegisterUser } from "@/modules/identity/application/register-user";
import { PrismaUserRepository } from "@/modules/identity/infrastructure/prisma-user.repository";
import { bcryptPasswordHasher } from "@/modules/identity/infrastructure/bcrypt-password-hasher";

function build() {
  // Seating
  const seatHolds = new PrismaSeatHoldRepository(prisma);
  const getActiveHold = new GetActiveHold(seatHolds);
  const extendHold = new ExtendHold(seatHolds);
  const seating = {
    holdSeats: new HoldSeats(seatHolds, cryptoHoldTokenGenerator, systemClock, serverEnv.seatHoldMinutes),
    releaseHold: new ReleaseHold(seatHolds),
    getShowInventory: new GetShowInventory(seatHolds, new PrismaShowInventoryReader(prisma)),
    expireStaleHolds: new ExpireStaleHolds(seatHolds),
  };

  // Booking (reads holds through seating, pays through Stripe)
  const stripeKeys = () => ({
    secretKey: serverEnv.stripeSecretKey(),
    publishableKey: serverEnv.stripePublishableKey(),
    webhookSecret: serverEnv.stripeWebhookSecret(),
  });
  const payments = new StripePaymentGateway(stripeKeys);
  const confirmPaidBooking = new ConfirmPaidBooking(new PrismaBookingUnitOfWork(prisma), cryptoIdGenerator);
  const bookingRepository = new PrismaBookingRepository(prisma);
  const booking = {
    startCheckout: new StartCheckout(
      {
        findActiveHold: (showId, userId, holdToken) => getActiveHold.execute(showId, userId, holdToken),
        extendHold: (showId, userId, holdToken, until) => extendHold.execute({ showId, userId, holdToken, until }),
      },
      new PrismaShowLookup(prisma),
      bookingRepository,
      payments,
      confirmPaidBooking,
      serverEnv,
      systemClock,
    ),
    reconcilePaidCheckout: new ReconcilePaidCheckout(payments, confirmPaidBooking),
    paymentStatus: new GetPaymentStatus(payments),
    handlePaymentEvent: new HandlePaymentEvent(confirmPaidBooking),
    expireAbandonedBookings: new ExpireAbandonedBookings(bookingRepository, systemClock),
    webhooks: new StripeWebhookVerifier(stripeKeys),
    queries: new PrismaBookingQueries(prisma),
    ticketQr: qrcodeTicketRenderer,
  };

  const catalog = { queries: new PrismaCatalogQueries(prisma) };

  const admin = {
    queries: new PrismaAdminQueries(prisma),
    createShow: new CreateShow(new PrismaShowScheduler(prisma), systemClock),
  };

  // Sign-in itself is wired in ./auth.ts; sign-up only runs in Node pages.
  const identity = {
    registerUser: new RegisterUser(new PrismaUserRepository(prisma), bcryptPasswordHasher),
  };

  return { seating, booking, catalog, admin, identity };
}

export type Container = ReturnType<typeof build>;

let instance: Container | undefined;

/** The app's wired use cases, built once per server process. */
export function container(): Container {
  return (instance ??= build());
}
