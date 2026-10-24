import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { LoginForm, type LoginMode } from "@/components/login-form";
import { getAuthEmail } from "@/lib/auth";
import { devAuthEnabled, features } from "@/lib/env";
import { safeNext } from "@/lib/safe-next";

export const metadata: Metadata = { title: "Sign in" };
export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string; error?: string }>;
}) {
  const { next, error } = await searchParams;
  if (await getAuthEmail()) redirect(safeNext(next));

  const mode: LoginMode = features.supabase() ? "supabase" : devAuthEnabled() ? "dev" : "unconfigured";

  return (
    <AuthShell
      eyebrow={
        <>
          <span className="tally text-brand" />
          Sign in or create an account
        </>
      }
      title={
        <>
          Open your <em>ledger.</em>
        </>
      }
      description="Use your email. We'll send a one-time code, so there's no password to remember or leak."
      footer={
        <>
          By continuing you agree to the{" "}
          <Link href="/terms" className="hover:text-foreground underline underline-offset-2">
            Terms
          </Link>{" "}
          and{" "}
          <Link href="/privacy" className="hover:text-foreground underline underline-offset-2">
            Privacy Policy
          </Link>
          .
        </>
      }
    >
      {error && (
        <p className="bg-late/10 text-late-ink mb-5 rounded-xl px-4 py-3 text-sm">
          Sign-in failed: {error}
        </p>
      )}
      <LoginForm mode={mode} google={features.googleAuth()} next={next} />
    </AuthShell>
  );
}
