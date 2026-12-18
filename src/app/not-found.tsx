import Link from "next/link";
import { Logo } from "@/components/brand/logo";
import { Button } from "@/components/ui/button";
import { APP_NAME } from "@/lib/brand";

export default function NotFound() {
  return (
    <main className="bg-background relative isolate grid min-h-dvh place-items-center overflow-x-clip px-6 py-16">
      <div className="max-w-md text-center">
        <Link href="/" className="inline-block rounded-lg" aria-label={`${APP_NAME} home`}>
          <Logo size={30} />
        </Link>
        {/* The error code, as three stickers. */}
        <div aria-hidden className="mt-12 flex items-center justify-center gap-3">
          <span className="pop bg-brand text-brand-foreground font-display grid h-20 w-16 -rotate-6 place-items-center rounded-[18px] text-5xl font-bold">
            4
          </span>
          <span className="pop bg-mari font-display grid h-20 w-16 rotate-3 place-items-center rounded-[18px] text-5xl font-bold text-[#25170e]">
            0
          </span>
          <span className="pop bg-lilac font-display grid h-20 w-16 -rotate-2 place-items-center rounded-[18px] text-5xl font-bold text-[#25170e]">
            4
          </span>
        </div>
        <p className="label-caps mt-10">Error 404</p>
        <h1 className="headline mt-3 text-5xl">
          Not in the <em>ledger.</em>
        </h1>
        <p className="text-muted-foreground mt-4 leading-relaxed">
          This page doesn&apos;t exist, or it belongs to a workspace you&apos;re not part of.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <Button render={<Link href="/dashboard" />} size="lg">
            Go to your dashboard
          </Button>
          <Button render={<Link href="/" />} variant="outline" size="lg">
            Home
          </Button>
        </div>
      </div>
    </main>
  );
}
