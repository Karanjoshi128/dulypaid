"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { acceptInvite } from "@/app/onboarding/actions";

export function AcceptInviteButton({ token }: { token: string }) {
  const [pending, start] = useTransition();
  const router = useRouter();
  return (
    <Button
      variant="brand"
      size="xl"
      className="shadow-pop pop-press w-full border-2 dark:border-foreground/90"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await acceptInvite(token);
          if (!res.ok) return void toast.error(res.error);
          router.push("/dashboard");
          router.refresh();
        })
      }
    >
      {pending ? <Loader2 className="animate-spin" /> : null}
      Accept and open the workspace
      {!pending && <ArrowRight />}
    </Button>
  );
}
