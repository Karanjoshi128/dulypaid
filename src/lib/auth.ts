import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import type { Membership, Role, User, Workspace } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { createClient } from "@/lib/supabase/server";
import { devAuthEnabled, features, platformAdmins } from "@/lib/env";

export const WORKSPACE_COOKIE = "dulypaid_ws";
export const DEV_EMAIL_COOKIE = "dulypaid_dev_email";

// lastSeenAt feeds the admin panel; refreshing it every request is wasteful.
const SEEN_EVERY_MS = 10 * 60 * 1000;

export interface WorkspaceOption {
  id: string;
  name: string;
  handle: string;
  role: Role;
}

export interface Ctx {
  user: User;
  email: string;
  workspace: Workspace;
  workspaceId: string;
  role: Role;
  membership: Membership;
  workspaces: WorkspaceOption[];
  isPlatformAdmin: boolean;
}

/** The verified email of whoever is signed in, or null. */
export const getAuthEmail = cache(async (): Promise<string | null> => {
  if (features.supabase()) {
    try {
      const supabase = await createClient();
      const { data } = await supabase.auth.getClaims();
      const email = data?.claims?.email;
      return typeof email === "string" && email ? email.toLowerCase() : null;
    } catch {
      return null;
    }
  }
  if (!devAuthEnabled()) return null;
  const dev = (await cookies()).get(DEV_EMAIL_COOKIE)?.value;
  return dev ? dev.toLowerCase() : null;
});

/**
 * Who is making the request and which workspace they're in. Memoized per
 * request. `ctx` is null when signed out or when the user has no workspace yet
 * (`needsOnboarding`).
 */
export const getAuth = cache(
  async (): Promise<{ email: string | null; user: User | null; ctx: Ctx | null; needsOnboarding: boolean }> => {
    const email = await getAuthEmail();
    if (!email) return { email: null, user: null, ctx: null, needsOnboarding: false };

    const user = await findOrCreateUser(email);

    if (!user.lastSeenAt || Date.now() - user.lastSeenAt.getTime() > SEEN_EVERY_MS) {
      void prisma.user
        .update({ where: { id: user.id }, data: { lastSeenAt: new Date() } })
        .catch(() => {});
    }

    const memberships = await prisma.membership.findMany({
      where: { userId: user.id },
      include: { workspace: true },
      orderBy: { createdAt: "asc" },
    });
    if (memberships.length === 0) return { email, user, ctx: null, needsOnboarding: true };

    const wanted = (await cookies()).get(WORKSPACE_COOKIE)?.value;
    const current = memberships.find((m) => m.workspaceId === wanted) ?? memberships[0];
    const { workspace, ...membership } = current;

    return {
      email,
      user,
      needsOnboarding: false,
      ctx: {
        user,
        email,
        workspace,
        workspaceId: workspace.id,
        role: membership.role,
        membership,
        workspaces: memberships.map((m) => ({
          id: m.workspace.id,
          name: m.workspace.name,
          handle: m.workspace.handle,
          role: m.role,
        })),
        isPlatformAdmin: platformAdmins().includes(email),
      },
    };
  },
);

/** Read first: most requests come from existing users, and a write per request is waste. */
async function findOrCreateUser(email: string): Promise<User> {
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) return existing;
  try {
    return await prisma.user.create({ data: { email } });
  } catch {
    // Two first requests raced; the other one created it.
    return prisma.user.findUniqueOrThrow({ where: { email } });
  }
}

/** For pages: the context, or a redirect to sign-in / onboarding. */
export async function pageCtx(): Promise<Ctx> {
  const auth = await getAuth();
  if (!auth.email) redirect("/login");
  if (!auth.ctx) redirect("/onboarding");
  return auth.ctx;
}

// ---- Roles and capabilities

export type Capability =
  | "read"
  | "write" // deals, brands, invoices, payments, affiliates, media kit
  | "tax" // mark filings, confirm TDS
  | "settings" // business details, defaults
  | "admin"; // team, billing, delete workspace

const CAPS: Record<Role, Capability[]> = {
  OWNER: ["read", "write", "tax", "settings", "admin"],
  MANAGER: ["read", "write", "tax", "settings"],
  ACCOUNTANT: ["read", "tax"],
  VIEWER: ["read"],
};

export function can(role: Role, cap: Capability): boolean {
  return CAPS[role].includes(cap);
}

export const ROLE_LABEL: Record<Role, string> = {
  OWNER: "Owner",
  MANAGER: "Manager",
  ACCOUNTANT: "Accountant",
  VIEWER: "Viewer",
};

export const ROLE_HINT: Record<Role, string> = {
  OWNER: "Everything, including team and billing.",
  MANAGER: "Runs deals, invoices and settings. No team or billing.",
  ACCOUNTANT: "Reads everything, exports, marks returns filed and TDS confirmed.",
  VIEWER: "Read only.",
};

/** A failure the person should read, as opposed to a bug. */
export class UserError extends Error {}

/** For Server Actions and route handlers: the context with a capability, or throw. */
export async function requireCtx(cap: Capability = "read"): Promise<Ctx> {
  const { ctx } = await getAuth();
  if (!ctx) throw new UserError("Your session has expired. Sign in again.");
  if (!can(ctx.role, cap)) {
    throw new UserError(`Your role (${ROLE_LABEL[ctx.role]}) can't do that. Ask the workspace owner.`);
  }
  return ctx;
}

/** Display name for activity logs. */
export function actorName(ctx: Pick<Ctx, "user" | "email">): string {
  return ctx.user.name?.trim() || ctx.email.split("@")[0];
}
