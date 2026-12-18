"use client";

import { useEffect, useState, useTransition } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { LayoutGrid, Loader2, Rows3, Search, X } from "lucide-react";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/form";
import { useActiveInView } from "@/lib/use-active-in-view";
import { cn } from "@/lib/utils";

function useParamSetter() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const [pending, start] = useTransition();
  const set = (patch: Record<string, string | null>) => {
    const next = new URLSearchParams(params.toString());
    for (const [k, val] of Object.entries(patch)) {
      if (val === null || val === "") next.delete(k);
      else next.set(k, val);
    }
    const qs = next.toString();
    start(() => router.replace(qs ? `${pathname}?${qs}` : pathname, { scroll: false }));
  };
  return { params, set, pending };
}

/** Search box + FY picker + optional view switch, all kept in the URL. */
export function ListToolbar({
  placeholder = "Search…",
  fys,
  currentFy,
  allowAllFy = true,
  views,
  children,
}: {
  placeholder?: string;
  fys?: string[];
  currentFy?: string;
  allowAllFy?: boolean;
  views?: { value: string; label: string; icon: "rows" | "board" }[];
  children?: React.ReactNode;
}) {
  const { params, set, pending } = useParamSetter();
  const [q, setQ] = useState(params.get("q") ?? "");

  useEffect(() => {
    const current = params.get("q") ?? "";
    if (q === current) return;
    const t = setTimeout(() => set({ q: q.trim() || null }), 250);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q]);

  const view = params.get("view") ?? views?.[0]?.value;

  return (
    <div className="flex flex-wrap items-center gap-2">
      <div className="relative min-w-0 flex-1 basis-56">
        <Search className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2" />
        <Input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="pr-9 pl-9" aria-label="Search" />
        {pending ? (
          <Loader2 className="text-muted-foreground absolute top-1/2 right-3 size-4 -translate-y-1/2 animate-spin" />
        ) : (
          q && (
            <button type="button" aria-label="Clear search" onClick={() => setQ("")} className="text-muted-foreground hover:text-foreground absolute top-1/2 right-2.5 -translate-y-1/2">
              <X className="size-4" />
            </button>
          )
        )}
      </div>
      {fys && (
        <NativeSelect
          aria-label="Financial year"
          className="w-[9.75rem] shrink-0"
          value={params.get("fy") ?? currentFy ?? ""}
          onChange={(e) => set({ fy: e.target.value })}
        >
          {allowAllFy && <option value="all">All years</option>}
          {fys.map((fy) => (
            <option key={fy} value={fy}>
              FY {fy}
            </option>
          ))}
        </NativeSelect>
      )}
      {children}
      {views && (
        <div className="bg-muted flex h-9 shrink-0 rounded-lg p-[3px]" role="group" aria-label="View">
          {views.map((v) => {
            const Icon = v.icon === "board" ? LayoutGrid : Rows3;
            return (
              <button
                key={v.value}
                type="button"
                aria-pressed={view === v.value}
                onClick={() => set({ view: v.value === views[0].value ? null : v.value })}
                className={cn(
                  "flex items-center gap-1.5 rounded-md px-2.5 text-[0.8125rem] font-medium transition-colors",
                  view === v.value ? "bg-card shadow-[0_0_0_1.5px_var(--foreground)]" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Icon className="size-3.5" />
                <span className="max-sm:sr-only">{v.label}</span>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/** Filter tabs as links (work without JS); scroll sideways on phones. */
export function FilterTabs({
  tabs,
  current,
  param = "status",
  basePath,
  keep,
  defaultValue = "all",
}: {
  tabs: { value: string; label: string; count?: number; tone?: "late" | "due" }[];
  current: string;
  param?: string;
  basePath: string;
  keep?: Record<string, string | undefined>;
  /** The tab shown when the URL has no param. */
  defaultValue?: string;
}) {
  const ref = useActiveInView<HTMLDivElement>(current);
  return (
    <div ref={ref} className="-mx-4 overflow-x-auto px-4 scrollbar-none sm:mx-0 sm:px-0">
      <nav className="flex w-max gap-1 border-b" aria-label="Filter">
        {tabs.map((t) => {
          const qs = new URLSearchParams();
          for (const [k, v] of Object.entries(keep ?? {})) if (v) qs.set(k, v);
          if (t.value !== defaultValue) qs.set(param, t.value);
          const href = qs.toString() ? `${basePath}?${qs}` : basePath;
          const active = current === t.value;
          return (
            <Link
              key={t.value}
              href={href}
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "relative flex h-10 items-center gap-1.5 px-3 text-[0.8125rem] font-medium whitespace-nowrap transition-colors",
                active ? "text-foreground" : "text-muted-foreground hover:text-foreground",
              )}
            >
              {t.label}
              {t.count !== undefined && (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-px text-[0.625rem] font-bold tabular-nums",
                    t.tone === "late" && t.count > 0
                      ? "bg-late/12 text-late-ink"
                      : t.tone === "due" && t.count > 0
                        ? "bg-due/15 text-due-ink"
                        : "bg-muted text-muted-foreground",
                  )}
                >
                  {t.count}
                </span>
              )}
              {active && <span className="bg-foreground absolute inset-x-2 -bottom-px h-0.5 rounded-full" />}
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

/** Just the financial-year picker, kept in the URL. */
export function FyPicker({ fys, current, className }: { fys: string[]; current: string; className?: string }) {
  const { set } = useParamSetter();
  return (
    <NativeSelect
      aria-label="Financial year"
      className={cn("w-[9.75rem] shrink-0", className)}
      value={current}
      onChange={(e) => set({ fy: e.target.value })}
    >
      {fys.map((fy) => (
        <option key={fy} value={fy}>
          FY {fy}
        </option>
      ))}
    </NativeSelect>
  );
}
