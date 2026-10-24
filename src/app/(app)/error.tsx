"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function AppError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <div className="mx-auto max-w-lg py-16 text-center">
      <div className="label-caps">Something went wrong</div>
      <h1 className="headline mt-3 text-4xl">
        That didn&apos;t <em>add up.</em>
      </h1>
      <p className="text-muted-foreground mt-4 leading-relaxed">
        This page hit an error. Your data is safe. Try again, and if it keeps happening, send us the reference below.
      </p>
      {error.digest && <p className="figure text-muted-foreground mt-3 text-xs">Ref: {error.digest}</p>}
      <div className="mt-8 flex justify-center gap-2">
        <Button onClick={reset}>
          <RotateCcw /> Try again
        </Button>
        <Button render={<Link href="/dashboard" />} variant="outline">
          Overview
        </Button>
      </div>
    </div>
  );
}
