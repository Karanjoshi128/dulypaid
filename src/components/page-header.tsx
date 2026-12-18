import Link from "next/link";
import { ChevronLeft } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * The editorial header every app page opens with: a mono eyebrow, a serif
 * headline, an optional line of context, and the page's primary actions.
 */
export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
  back,
  className,
}: {
  eyebrow?: React.ReactNode;
  title: React.ReactNode;
  description?: React.ReactNode;
  actions?: React.ReactNode;
  back?: { href: string; label: string };
  className?: string;
}) {
  return (
    <div className={cn("flex flex-wrap items-end justify-between gap-x-8 gap-y-5", className)}>
      <div className="min-w-0 space-y-2.5">
        {back && (
          <Link
            href={back.href}
            className="text-muted-foreground hover:text-foreground -ml-1 inline-flex items-center gap-1 text-[0.8125rem] font-semibold transition-colors"
          >
            <ChevronLeft className="size-4" />
            {back.label}
          </Link>
        )}
        {eyebrow && <div className="label-caps flex flex-wrap items-center gap-2">{eyebrow}</div>}
        <h1 className="headline text-[2.125rem] break-words sm:text-[2.75rem]">{title}</h1>
        {description && (
          <div className="text-muted-foreground max-w-2xl text-[0.9375rem] leading-relaxed font-medium text-pretty">
            {description}
          </div>
        )}
      </div>
      {actions && <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">{actions}</div>}
    </div>
  );
}

/** A small keyboard hint, e.g. <Kbd>N</Kbd>. */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "border-border bg-muted text-muted-foreground inline-flex h-5 min-w-5 items-center justify-center rounded-[5px] border px-1 font-mono text-[0.625rem] leading-none font-medium shadow-[inset_0_-1px_0_0_var(--border)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

/** A titled section card used across pages. */
export function Section({
  title,
  description,
  action,
  children,
  className,
  bodyClassName,
}: {
  title?: React.ReactNode;
  description?: React.ReactNode;
  action?: React.ReactNode;
  children: React.ReactNode;
  className?: string;
  bodyClassName?: string;
}) {
  return (
    <section className={cn("bg-card min-w-0 rounded-[22px] border-[1.5px]", className)}>
      {(title || action) && (
        <div className="flex flex-wrap items-start justify-between gap-3 px-5 pt-5 sm:px-6">
          <div className="min-w-0">
            {title && <h2 className="font-display text-lg leading-snug font-semibold tracking-[-0.015em]">{title}</h2>}
            {description && <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">{description}</p>}
          </div>
          {action}
        </div>
      )}
      <div className={cn("p-5 sm:p-6", title || action ? "pt-4 sm:pt-4" : "", bodyClassName)}>{children}</div>
    </section>
  );
}

/** Empty state on ruled paper. */
export function EmptyState({
  icon: Icon,
  title,
  body,
  action,
  className,
}: {
  icon?: React.ComponentType<{ className?: string }>;
  title: React.ReactNode;
  body?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "bg-card relative isolate flex flex-col items-center overflow-hidden rounded-[22px] border-[1.5px] border-dashed px-6 py-14 text-center",
        className,
      )}
    >
      <div
        aria-hidden
        className="bg-ruled pointer-events-none absolute inset-0 -z-10 mask-[radial-gradient(ellipse_at_center,black,transparent_70%)]"
      />
      {Icon && (
        <span className="tint-0 tint-bg mb-4 grid size-12 -rotate-6 place-items-center rounded-[14px]">
          <Icon className="size-5" />
        </span>
      )}
      <h3 className="headline text-[1.75rem]">{title}</h3>
      {body && <p className="text-muted-foreground mt-2 max-w-sm text-sm leading-relaxed">{body}</p>}
      {action && <div className="mt-5 flex flex-wrap justify-center gap-2">{action}</div>}
    </div>
  );
}
