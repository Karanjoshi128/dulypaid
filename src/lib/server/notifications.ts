import "server-only";
import type { Workspace } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { addDays, dateToISO, instantToISO, todayISO } from "@/lib/dates";
import { computeReminders, type Reminder, type ReminderInput } from "@/lib/reminders";
import { deadlinesBetween, type TaxSettings } from "@/lib/tax-calendar";
import { deliverableLabel } from "@/lib/labels";

const SYNC_EVERY_MS = 10 * 60 * 1000;
/** Notifications created outside the reminders engine. */
/** Event notifications (inquiries, brand opened / says paid) stay until read, then a week. */
const MANUAL_KEY = /^(inquiry|opened|brandpaid):/;
/** Deadlines missed this long ago stop nagging (they were likely filed elsewhere). */
const LATE_LOOKBACK_DAYS = 60;

/**
 * Tax settings for the calendar. Deadlines before the workspace joined are
 * left out of deadlinesBetween() (reminders, Home, calendar), so a new creator
 * isn't shown as late on dates that passed before they signed up.
 */
export function taxSettingsOf(ws: Workspace, presumptive = false): TaxSettings {
  return {
    gstRegistered: ws.gstRegistered,
    gstFrequency: ws.gstFrequency,
    stateCode: ws.stateCode,
    gstStateCategory: ws.gstStateCategory,
    trackAdvanceTax: ws.trackAdvanceTax,
    presumptive,
    itrDueOn: ws.itrDueOn,
    trackFrom: instantToISO(ws.createdAt),
  };
}

/** Everything the reminders engine needs, read in a handful of queries. */
export async function buildReminderInput(ws: Workspace, today = todayISO()): Promise<ReminderInput> {
  const [invoices, deals, deliverables, payments, filings, fyPlans] = await Promise.all([
    prisma.invoice.findMany({
      where: { workspaceId: ws.id, status: { in: ["ISSUED", "SENT"] } },
      select: {
        id: true,
        number: true,
        dealId: true,
        dueOn: true,
        total: true,
        brand: { select: { name: true } },
        payments: { select: { amount: true, tdsDeducted: true } },
      },
    }),
    prisma.deal.findMany({
      where: { workspaceId: ws.id, stage: { notIn: ["LOST", "INBOUND"] } },
      select: {
        id: true,
        title: true,
        stage: true,
        exclusivityUntil: true,
        usageRightsUntil: true,
        brand: { select: { name: true } },
        invoices: { where: { status: { in: ["ISSUED", "SENT"] } }, select: { id: true } },
        deliverables: { select: { status: true, wentLiveOn: true, goLiveOn: true } },
      },
    }),
    prisma.deliverable.findMany({
      where: {
        workspaceId: ws.id,
        status: { not: "LIVE" },
        deal: { stage: { notIn: ["LOST", "INBOUND", "NEGOTIATING"] } },
      },
      select: {
        id: true,
        dealId: true,
        type: true,
        platform: true,
        quantity: true,
        title: true,
        status: true,
        draftDueOn: true,
        submittedOn: true,
        goLiveOn: true,
        deal: { select: { brand: { select: { name: true } } } },
      },
    }),
    prisma.payment.findMany({
      where: { workspaceId: ws.id, tdsDeducted: { gt: 0 }, tdsStatus: { not: "CONFIRMED" } },
      select: {
        id: true,
        dealId: true,
        receivedOn: true,
        tdsDeducted: true,
        tdsStatus: true,
        deal: { select: { brand: { select: { name: true } } } },
      },
    }),
    prisma.taxFiling.findMany({ where: { workspaceId: ws.id }, select: { kind: true, period: true } }),
    prisma.fyPlan.findMany({ where: { workspaceId: ws.id }, select: { fy: true, presumptive: true } }),
  ]);

  const filed = new Set(filings.map((f) => `${f.kind}:${f.period}`));
  const createdOn = instantToISO(ws.createdAt);
  const lookback = addDays(today, -LATE_LOOKBACK_DAYS);
  const from = createdOn > lookback ? createdOn : lookback;
  const deadlines = deadlinesBetween(
    from,
    addDays(today, 40),
    taxSettingsOf(ws),
    fyPlans.filter((p) => p.presumptive).map((p) => p.fy),
  ).filter((d) => !filed.has(`${d.kind}:${d.period}`));

  return {
    today,
    leadDays: ws.reminderLeadDays,
    msme: { enabled: ws.msmeRegistered, bankRateBps: ws.msmeBankRateBps },
    invoices: invoices.map((i) => ({
      id: i.id,
      number: i.number,
      dealId: i.dealId,
      brandName: i.brand.name,
      dueOn: dateToISO(i.dueOn),
      total: i.total,
      settled: i.payments.reduce((s, p) => s + p.amount + p.tdsDeducted, 0),
    })),
    deals: deals.map((d) => {
      const all = d.deliverables.length > 0 && d.deliverables.every((v) => v.status === "LIVE");
      const liveDates = d.deliverables
        .map((v) => dateToISO(v.wentLiveOn ?? v.goLiveOn))
        .filter((x): x is string => Boolean(x))
        .sort();
      return {
        id: d.id,
        title: d.title,
        brandName: d.brand.name,
        stage: d.stage,
        hasLiveInvoice: d.invoices.length > 0,
        allLiveOn: all ? liveDates[liveDates.length - 1] ?? null : null,
        exclusivityUntil: dateToISO(d.exclusivityUntil),
        usageRightsUntil: dateToISO(d.usageRightsUntil),
      };
    }),
    deliverables: deliverables.map((v) => ({
      id: v.id,
      dealId: v.dealId,
      brandName: v.deal.brand.name,
      label: deliverableLabel(v),
      status: v.status,
      draftDueOn: dateToISO(v.draftDueOn),
      submittedOn: dateToISO(v.submittedOn),
      goLiveOn: dateToISO(v.goLiveOn),
    })),
    payments: payments.map((p) => ({
      id: p.id,
      dealId: p.dealId,
      brandName: p.deal.brand.name,
      receivedOn: dateToISO(p.receivedOn),
      tdsDeducted: p.tdsDeducted,
      tdsStatus: p.tdsStatus,
    })),
    deadlines,
  };
}

export async function activeReminders(ws: Workspace, today = todayISO()): Promise<Reminder[]> {
  return computeReminders(await buildReminderInput(ws, today));
}

/**
 * Brings the Notification table in line with what's true now. Keys make it
 * idempotent; read state survives; reminders that no longer apply resolve.
 */
export async function syncNotifications(ws: Workspace, today = todayISO()): Promise<Reminder[]> {
  const reminders = await activeReminders(ws, today);
  const existing = await prisma.notification.findMany({
    where: { workspaceId: ws.id },
    select: { id: true, key: true, resolvedAt: true, readAt: true, title: true, detail: true, severity: true },
  });
  const byKey = new Map(existing.map((n) => [n.key, n]));
  const live = new Set(reminders.map((r) => r.key));
  const now = new Date();

  const ops = [];
  for (const r of reminders) {
    const data = {
      category: r.category,
      kind: r.kind,
      severity: r.severity,
      subject: r.subject,
      title: r.title,
      detail: r.detail,
      href: r.href,
      dueOn: r.dueOn ? new Date(`${r.dueOn}T00:00:00Z`) : null,
    };
    const prev = byKey.get(r.key);
    if (!prev) {
      ops.push(prisma.notification.create({ data: { workspaceId: ws.id, key: r.key, ...data } }));
    } else if (prev.resolvedAt) {
      // It came back (e.g. a draft was sent back for changes): show it again.
      ops.push(
        prisma.notification.update({
          where: { id: prev.id },
          data: { ...data, resolvedAt: null, readAt: null },
        }),
      );
    } else if (prev.title !== r.title || prev.detail !== r.detail || prev.severity !== r.severity) {
      ops.push(prisma.notification.update({ where: { id: prev.id }, data }));
    }
  }
  // Engine keys resolve when their condition clears; manual ones (inquiries) stay until read.
  const weekAgo = now.getTime() - 7 * 24 * 60 * 60 * 1000;
  const stale = existing
    .filter((n) =>
      !n.resolvedAt && MANUAL_KEY.test(n.key)
        ? Boolean(n.readAt && n.readAt.getTime() < weekAgo)
        : !n.resolvedAt && !live.has(n.key),
    )
    .map((n) => n.id);
  if (stale.length) {
    ops.push(
      prisma.notification.updateMany({ where: { id: { in: stale } }, data: { resolvedAt: now } }),
    );
  }
  ops.push(prisma.workspace.update({ where: { id: ws.id }, data: { notificationsSyncedAt: now } }));
  await prisma.$transaction(ops);
  return reminders;
}

/** Called from the app layout: cheap unless the last sync is stale. */
export async function maybeSyncNotifications(ws: Workspace): Promise<void> {
  const last = ws.notificationsSyncedAt?.getTime() ?? 0;
  if (Date.now() - last < SYNC_EVERY_MS) return;
  try {
    await syncNotifications(ws);
  } catch (e) {
    console.error("[notifications] sync failed", e);
  }
}

/** Marks the workspace stale so the next page load re-syncs. Call after writes. */
export async function touchReminders(workspaceId: string): Promise<void> {
  await prisma.workspace.update({ where: { id: workspaceId }, data: { notificationsSyncedAt: null } });
}

export async function unreadCount(workspaceId: string): Promise<number> {
  return prisma.notification.count({
    where: { workspaceId, resolvedAt: null, readAt: null },
  });
}
