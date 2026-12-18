"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/** The site header's shell: clear over the hero, a solid bar with a rule once you scroll. */
export function HeaderFrame({ children }: { children: React.ReactNode }) {
  const [scrolled, setScrolled] = useState(false);
  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 8);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  return (
    <header
      data-scrolled={scrolled || undefined}
      className={cn(
        "sticky top-0 z-40 border-b-[1.5px] transition-[background-color,border-color] duration-200",
        scrolled
          ? "bg-background/90 supports-backdrop-filter:bg-background/80 border-[var(--color-border)] backdrop-blur-xl"
          : "border-transparent bg-transparent",
      )}
    >
      {children}
    </header>
  );
}
