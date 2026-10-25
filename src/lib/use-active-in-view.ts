"use client";

import { useEffect, useRef } from "react";

/**
 * For a sideways-scrolling tab strip: keeps the item marked
 * aria-current="page" in view, so on a phone the tab you're on isn't the one
 * cut off at the edge. Sets scrollLeft directly; scrollIntoView would also
 * scroll the page.
 */
export function useActiveInView<T extends HTMLElement>(key: unknown) {
  const ref = useRef<T>(null);
  useEffect(() => {
    const strip = ref.current;
    const active = strip?.querySelector<HTMLElement>('[aria-current="page"]');
    if (!strip || !active || strip.scrollWidth <= strip.clientWidth) return;
    const a = active.getBoundingClientRect();
    const s = strip.getBoundingClientRect();
    if (a.left >= s.left && a.right <= s.right) return;
    strip.scrollLeft += a.left - s.left - (s.width - a.width) / 2;
  }, [key]);
  return ref;
}
