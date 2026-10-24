import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <main className="bg-background relative isolate grid min-h-dvh place-items-center overflow-hidden px-6">
      <div aria-hidden className="bg-ruled pointer-events-none absolute inset-0 -z-10 mask-[radial-gradient(ellipse_at_center,black,transparent_70%)]" />
      <div className="max-w-md text-center">
        <Link href="/" className="inline-block" aria-label="Home">
          <Logo size={28} />
        </Link>
        <div className="label-caps mt-10">Error 404</div>
        <h1 className="headline mt-3 text-5xl">
          Not in the <em>ledger.</em>
        </h1>
        <p className="text-muted-foreground mt-4 leading-relaxed">
          This page doesn&apos;t exist, or it belongs to a workspace you&apos;re not part of.
        </p>
        <div className="mt-8 flex justify-center gap-2">
          <Button render={<Link href="/dashboard" />}>Go to your dashboard</Button>
          <Button render={<Link href="/" />} variant="outline">
            Home
          </Button>
        </div>
      </div>
    </main>
  );
}
