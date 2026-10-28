import "server-only";
import type { Workspace } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { features } from "@/lib/env";
import { UserError } from "@/lib/auth";
import { limitsFor, planState, type Limits, type PlanState } from "@/lib/plans";
import { todayISO } from "@/lib/dates";
import { APP_NAME } from "@/lib/brand";

export function getPlan(ws: Workspace): PlanState {
  return planState(ws, features.billing());
}

export function getLimits(ws: Workspace): Limits {
  return limitsFor(getPlan(ws));
}

export function planLabel(state: PlanState): string {
  if (state.reason === "early_access") return "Early access";
  if (state.plan === "PRO") return state.reason === "comp" ? "Pro (comp)" : "Pro";
  return "Free";
}

const UPGRADE = "Upgrade to Pro in Settings → Billing to lift this limit.";

export async function assertCanAddDeal(ws: Workspace): Promise<void> {
  const limit = getLimits(ws).activeDeals;
  if (!Number.isFinite(limit)) return;
  // Inbound leads (e.g. media-kit inquiries) don't count until you work on them.
  const active = await prisma.deal.count({
    where: { workspaceId: ws.id, stage: { notIn: ["CLOSED", "LOST", "INBOUND"] } },
  });
  if (active >= limit) {
    throw new UserError(`The Free plan tracks ${limit} open deals at a time. Close or archive one, or upgrade. ${UPGRADE}`);
  }
}

export async function assertCanIssueInvoice(ws: Workspace): Promise<void> {
  const limit = getLimits(ws).invoicesPerMonth;
  if (!Number.isFinite(limit)) return;
  // Counted by when it was issued, so backdating the invoice date doesn't dodge the limit.
  const month = todayISO().slice(0, 7);
  const count = await prisma.invoice.count({
    where: { workspaceId: ws.id, issuedAt: { gte: new Date(`${month}-01T00:00:00+05:30`) } },
  });
  if (count >= limit) throw new UserError(`The Free plan issues ${limit} invoices a month. ${UPGRADE}`);
}

export async function assertCanAddLink(ws: Workspace): Promise<void> {
  const limit = getLimits(ws).affiliateLinks;
  if (!Number.isFinite(limit)) return;
  const count = await prisma.affiliateLink.count({ where: { workspaceId: ws.id, archivedAt: null } });
  if (count >= limit) throw new UserError(`The Free plan includes ${limit} tracked links. ${UPGRADE}`);
}

export async function assertCanAddMember(ws: Workspace): Promise<void> {
  const limit = getLimits(ws).members;
  if (!Number.isFinite(limit)) return;
  const [members, invites] = await Promise.all([
    prisma.membership.count({ where: { workspaceId: ws.id } }),
    prisma.invite.count({ where: { workspaceId: ws.id, acceptedAt: null, expiresAt: { gt: new Date() } } }),
  ]);
  if (members + invites >= limit) throw new UserError(`Team members are a Pro feature. ${UPGRADE}`);
}

export function assertFeature(ws: Workspace, key: "emailDigest" | "emailToBrands" | "aiImport" | "attachments"): void {
  if (!getLimits(ws)[key]) {
    const names = {
      emailDigest: "Email digests",
      emailToBrands: `Emailing brands from ${APP_NAME}`,
      aiImport: "Import from a brief",
      attachments: "File attachments",
    };
    throw new UserError(`${names[key]} is a Pro feature. ${UPGRADE}`);
  }
}
