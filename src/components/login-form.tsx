"use client";

import { useEffect, useState, useTransition } from "react";
import { toast } from "sonner";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowLeft, ArrowRight, Loader2, Mail, TerminalSquare } from "lucide-react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { devSignIn } from "@/app/login/actions";
import { safeNext } from "@/lib/safe-next";

// Supabase allows one code per email every 60 seconds by default.
const RESEND_COOLDOWN_S = 60;

export type LoginMode = "supabase" | "dev" | "unconfigured";


/**
 * Passwordless sign-in with an emailed one-time code. A code, not a magic
 * link: mail scanners prefetch links and burn the single-use token, so links
 * fail with "otp_expired" for a share of users. A code can't be prefetched.
 */
export function LoginForm({
  mode,
  google,
  next,
}: {
  mode: LoginMode;
  google: boolean;
  next?: string;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"email" | "code">("email");
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(0);
  const [pending, startTransition] = useTransition();
  const target = safeNext(next);

  useEffect(() => {
    if (cooldown <= 0) return;
    const id = window.setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => window.clearTimeout(id);
  }, [cooldown]);

  if (mode === "unconfigured") {
    return (
      <div className="bg-card rounded-[18px] border-[1.5px] px-4 py-3 text-sm leading-relaxed">
        Sign-in isn&apos;t configured on this deployment yet. Add the Supabase
        keys from <span className="font-mono">SETUP.md</span> and redeploy.
      </div>
    );
  }

  if (mode === "dev") {
    return (
      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          startTransition(async () => {
            const res = await devSignIn(email, target);
            if (res && !res.ok) toast.error(res.error);
          });
        }}
      >
        <div className="bg-due/15 text-due-ink flex items-start gap-3 rounded-[18px] px-4 py-3 text-sm">
          <TerminalSquare className="mt-0.5 size-4 shrink-0" />
          <p>
            <span className="font-bold">Local development.</span> Supabase
            isn&apos;t configured, so any email signs in. This never runs in
            production.
          </p>
        </div>
        <div className="space-y-2">
          <label htmlFor="email" className="label-caps block">
            Email
          </label>
          <Input
            id="email"
            type="email"
            required
            autoFocus
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="h-12 rounded-[14px] text-base md:text-base"
          />
        </div>
        <Button type="submit" variant="brand" size="xl" disabled={pending} className="shadow-pop pop-press w-full border-2 dark:border-foreground/90">
          {pending ? <Loader2 className="animate-spin" /> : null}
          Continue
        </Button>
      </form>
    );
  }

  async function sendCode(resend = false) {
    const address = email.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(address)) return toast.error("Enter a valid email");
    setLoading(true);
    const t = toast.loading(resend ? "Resending code…" : "Sending your code…");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.signInWithOtp({
        email: address,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}`,
        },
      });
      if (error) throw error;
      setEmail(address);
      setCode("");
      setCooldown(RESEND_COOLDOWN_S);
      toast.success(`Code sent to ${address}`, { id: t });
      setStep("code");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Couldn't send the code", { id: t });
    } finally {
      setLoading(false);
    }
  }

  async function verify() {
    const token = code.trim();
    if (token.length < 6) return toast.error("Enter the code from your email");
    setLoading(true);
    const t = toast.loading("Signing you in…");
    try {
      const supabase = createClient();
      const { error } = await supabase.auth.verifyOtp({ email, token, type: "email" });
      if (error) throw error;
      toast.success("Signed in", { id: t });
      // A hard navigation makes the server read the fresh auth cookies.
      window.location.href = target;
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "That code didn't work. Try again.", { id: t });
      setLoading(false);
    }
  }

  async function withGoogle() {
    const supabase = createClient();
    const { error } = await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback?next=${encodeURIComponent(target)}` },
    });
    if (error) toast.error(error.message);
  }

  return (
    <AnimatePresence mode="wait" initial={false}>
      {step === "code" ? (
        <motion.form
          key="code"
          initial={{ opacity: 0, x: 16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: -16 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            verify();
          }}
        >
          <div className="bg-card flex items-start gap-3 rounded-[18px] border-[1.5px] px-4 py-3">
            <Mail className="text-brand-ink mt-0.5 size-4 shrink-0" />
            <p className="text-sm leading-relaxed">
              <span className="font-bold">Check your inbox.</span>{" "}
              <span className="text-muted-foreground">
                We sent a sign-in code to{" "}
                <span className="text-foreground font-semibold break-all">{email}</span>.
              </span>
            </p>
          </div>
          <div className="space-y-2">
            <label htmlFor="code" className="label-caps block">
              Sign-in code
            </label>
            {/* Supabase's OTP length is configurable (6-10 digits). */}
            <Input
              id="code"
              inputMode="numeric"
              autoComplete="one-time-code"
              autoFocus
              placeholder="••••••"
              maxLength={10}
              value={code}
              onChange={(e) => setCode(e.target.value.replace(/\D/g, "").slice(0, 10))}
              className="h-14 text-center font-mono text-2xl tracking-[0.45em] md:text-2xl"
            />
          </div>
          <Button type="submit" variant="brand" size="xl" disabled={loading || code.length < 6} className="shadow-pop pop-press w-full border-2 dark:border-foreground/90">
            {loading ? <Loader2 className="animate-spin" /> : null}
            {loading ? "Signing in…" : "Verify and sign in"}
          </Button>
          <div className="text-muted-foreground flex items-center justify-between text-sm">
            <button
              type="button"
              disabled={loading}
              onClick={() => {
                setStep("email");
                setCode("");
              }}
              className="hover:text-foreground inline-flex items-center gap-1.5 font-semibold transition-colors disabled:opacity-50"
            >
              <ArrowLeft className="size-3.5" /> Different email
            </button>
            <button
              type="button"
              disabled={loading || cooldown > 0}
              onClick={() => sendCode(true)}
              className="hover:text-foreground text-xs font-semibold tabular-nums transition-colors disabled:opacity-60"
            >
              {cooldown > 0 ? `Resend in 0:${String(cooldown).padStart(2, "0")}` : "Resend code"}
            </button>
          </div>
        </motion.form>
      ) : (
        <motion.div
          key="email"
          initial={{ opacity: 0, x: -16 }}
          animate={{ opacity: 1, x: 0 }}
          exit={{ opacity: 0, x: 16 }}
          transition={{ duration: 0.22, ease: [0.2, 0.8, 0.2, 1] }}
          className="space-y-5"
        >
          {google && (
            <>
              <Button type="button" variant="outline" size="xl" className="w-full border-2" onClick={withGoogle}>
                <GoogleIcon /> Continue with Google
              </Button>
              <div className="text-muted-foreground flex items-center gap-3 text-xs font-semibold">
                <span className="bg-border h-px flex-1" />
                or with email
                <span className="bg-border h-px flex-1" />
              </div>
            </>
          )}
          <form
            className="space-y-5"
            onSubmit={(e) => {
              e.preventDefault();
              sendCode();
            }}
          >
            <div className="space-y-2">
              <label htmlFor="email" className="label-caps block">
                Email
              </label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                autoFocus
                placeholder="you@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="h-12 rounded-[14px] text-base md:text-base"
              />
            </div>
            <Button type="submit" variant="brand" size="xl" disabled={loading} className="group shadow-pop pop-press w-full border-2 dark:border-foreground/90">
              {loading ? <Loader2 className="animate-spin" /> : null}
              {loading ? "Sending…" : "Email me a sign-in code"}
              {!loading && <ArrowRight className="transition-transform group-hover:translate-x-0.5" />}
            </Button>
          </form>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

function GoogleIcon() {
  return (
    <svg viewBox="0 0 24 24" className="size-4" aria-hidden>
      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.27-4.74 3.27-8.1z" />
      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.84 14.1A6.6 6.6 0 0 1 5.5 12c0-.73.13-1.44.34-2.1V7.06H2.18A11 11 0 0 0 1 12c0 1.77.42 3.45 1.18 4.94l3.66-2.84z" />
      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1A11 11 0 0 0 2.18 7.06l3.66 2.84C6.71 7.31 9.14 5.38 12 5.38z" />
    </svg>
  );
}
