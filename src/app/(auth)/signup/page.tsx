import Link from "next/link";
import { redirect } from "next/navigation";
import { auth } from "@/server/auth";
import { safeCallbackUrl } from "@/shared/lib/safe-redirect";
import { SiteHeader } from "@/app/_components/SiteHeader";
import { SignUpForm } from "./SignUpForm";

export const metadata = { title: "Create account — Meridian" };

export default async function SignUpPage({ searchParams }: { searchParams: Promise<{ callbackUrl?: string }> }) {
  const session = await auth();
  const callbackUrl = safeCallbackUrl((await searchParams).callbackUrl);
  if (session?.user) redirect(callbackUrl);

  return (
    <>
      <SiteHeader />
      <main className="mx-auto max-w-md px-4 py-12">
        <div className="w-full rounded-2xl border border-border bg-panel p-6 shadow-glow">
          <h1 className="text-2xl font-semibold">Create your account</h1>
          <p className="mt-1 text-sm text-muted">Hold seats, pay, and keep your tickets in one place.</p>
          <SignUpForm callbackUrl={callbackUrl} />
          <p className="mt-4 text-sm text-muted">
            Already have an account?{" "}
            <Link href={`/signin?${new URLSearchParams({ callbackUrl })}`} className="text-gold hover:underline">Sign in</Link>
          </p>
        </div>
      </main>
    </>
  );
}
