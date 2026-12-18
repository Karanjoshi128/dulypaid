"use client";

import { useTransition } from "react";
import Link from "next/link";
import { toast } from "sonner";
import { Loader2, Mail } from "lucide-react";
import { Button } from "@/components/ui/button";
import { sendTestDigest } from "./actions";

export function DigestCard({
  frequency,
  emailConfigured,
  allowed,
}: {
  frequency: "DAILY" | "WEEKLY" | "OFF";
  emailConfigured: boolean;
  allowed: boolean;
}) {
  const [pending, start] = useTransition();
  const on = frequency !== "OFF" && emailConfigured && allowed;
  return (
    <section className="bg-card rounded-2xl border p-5">
      <div className="flex items-center gap-2">
        <Mail className="text-muted-foreground size-4" />
        <h2 className="text-[0.9375rem] font-semibold tracking-tight">Email digest</h2>
      </div>
      <p className="text-muted-foreground mt-2 text-sm leading-relaxed">
        {!emailConfigured
          ? "A morning email with what needs you is coming soon. Until then, every reminder shows here and under the bell."
          : !allowed
            ? "Daily email digests are part of Pro. Reminders still show here and in the sidebar."
            : frequency === "OFF"
              ? "You've turned the digest off. Reminders still show here."
              : frequency === "DAILY"
                ? "Every morning around 8 am IST, a single email lists what needs you. Nothing is sent on quiet days."
                : "Every Monday morning, one email with the week's reminders."}
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <Button render={<Link href="/settings/notifications" />} variant="outline" size="sm">
          {on ? "Change" : "Settings"}
        </Button>
        {emailConfigured && (
          <Button
            variant="ghost"
            size="sm"
            disabled={pending}
            onClick={() =>
              start(async () => {
                const res = await sendTestDigest();
                if (!res.ok) return void toast.error(res.error);
                toast.success(`Sent to ${res.data.to}`);
              })
            }
          >
            {pending && <Loader2 className="animate-spin" />}
            Send me today&apos;s
          </Button>
        )}
      </div>
    </section>
  );
}
