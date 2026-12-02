import Link from "next/link";
import { auth } from "@/server/auth";
import { isStaffRole } from "@/modules/identity/domain/roles";
import { Button } from "@/shared/ui/button";
import { signOutAction } from "./auth-actions";

/** Top navigation for every page except the full-screen show view. */
export async function SiteHeader() {
  const session = await auth();
  const user = session?.user;

  return (
    <header className="border-b border-border bg-black/20">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-3 px-4 py-4 sm:px-6">
        <Link href="/" className="flex items-center gap-2">
          <span className="h-2.5 w-2.5 rounded-full bg-gold shadow-[0_0_18px_rgba(214,178,94,0.6)]" />
          <span className="text-lg font-semibold tracking-wide">Meridian</span>
        </Link>
        <nav className="flex flex-wrap items-center gap-3 text-sm">
          <Link href="/cinemas" className="text-muted hover:text-text">Cinemas</Link>
          {user ? <Link href="/bookings" className="text-muted hover:text-text">My bookings</Link> : null}
          {isStaffRole(user?.role) ? <Link href="/admin" className="text-muted hover:text-text">Admin</Link> : null}
          {user ? (
            <>
              <span
                className="hidden max-w-[16rem] truncate rounded-full border border-border px-3 py-1 text-muted sm:inline"
                title={user.email ?? undefined}
              >
                {user.name || user.email}
              </span>
              <form action={signOutAction}>
                <Button type="submit" variant="secondary" size="sm">Sign out</Button>
              </form>
            </>
          ) : (
            <>
              <Link href="/signup" className="text-muted hover:text-text">Create account</Link>
              <Button asChild size="sm"><Link href="/signin">Sign in</Link></Button>
            </>
          )}
        </nav>
      </div>
    </header>
  );
}
