"use client";

import { useRef } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { markSent } from "../actions";

/** A plain link that also marks the invoice sent the first time it's used (WhatsApp share). */
export function MarkSentLink({
  invoiceId,
  className,
  children,
  ...rest
}: React.AnchorHTMLAttributes<HTMLAnchorElement> & { invoiceId: string | null }) {
  const router = useRouter();
  const done = useRef(false);
  return (
    <a
      {...rest}
      className={className}
      onClick={() => {
        if (!invoiceId || done.current) return;
        done.current = true;
        void markSent(invoiceId).then((res) => {
          if (!res.ok) return void (done.current = false);
          toast.success("Marked as sent");
          router.refresh();
        });
      }}
    >
      {children}
    </a>
  );
}
