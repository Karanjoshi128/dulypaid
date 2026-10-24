import "server-only";
import { ZodError } from "zod";
import { Prisma } from "@prisma/client";
import type { ActionResult } from "@/lib/action-result";
import { requireCtx, UserError, type Capability, type Ctx } from "@/lib/auth";

/**
 * Runs a Server Action body with an authorized context and turns failures into
 * a readable ActionResult. A production build replaces thrown error messages
 * with a generic one, so expected failures must be returned, not thrown.
 */
export async function runAction<T>(
  cap: Capability,
  fn: (ctx: Ctx) => Promise<T>,
): Promise<ActionResult<T>> {
  try {
    const ctx = await requireCtx(cap);
    return { ok: true, data: await fn(ctx) };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}

export function messageOf(e: unknown): string {
  if (e instanceof UserError) return e.message;
  if (e instanceof ZodError) {
    const first = e.issues[0];
    const field = first?.path?.length ? `${String(first.path[first.path.length - 1])}: ` : "";
    return first ? `${field}${first.message}` : "Check the form and try again.";
  }
  if (e instanceof Prisma.PrismaClientKnownRequestError) {
    if (e.code === "P2002") return "That already exists. Try a different value.";
    if (e.code === "P2025") return "That record no longer exists. Refresh the page.";
    if (e.code === "P2003") return "That's still in use elsewhere, so it can't be removed.";
  }
  // Re-throw Next's redirect/notFound signals untouched would be wrong here:
  // actions using runAction never redirect inside fn.
  console.error("[action]", e);
  return "Something went wrong. Please try again.";
}
