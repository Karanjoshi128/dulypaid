import "server-only";
import { prisma } from "@/lib/prisma";
import { instantToISO, todayISO, weekdayShort } from "@/lib/dates";
import { features } from "@/lib/env";
import { appUrl, APP_NAME } from "@/lib/brand";
import { digestSummary } from "@/lib/reminders";
import { syncNotifications } from "@/lib/server/notifications";
import { getLimits } from "@/lib/server/plan";
import { sendEmail } from "@/lib/server/email";
import { digestEmail } from "@/lib/server/email-templates";

export interface DailyJobResult {
  workspaces: number;
  reminders: number;
  digests: number;
  digestErrors: number;
  finished: boolean;
}

/**
 * Once a day (Vercel Cron, ~08:00 IST): refresh every workspace's reminders
 * and send digests. Stops cleanly before the function time limit; the next run
 * picks up where this one left off because it orders by the oldest sync.
 */
export async function runDailyJob(budgetMs = 240_000): Promise<DailyJobResult> {
  const started = Date.now();
  const today = todayISO();
  const monday = weekdayShort(today) === "Mon";
  const canEmail = features.email();
  const result: DailyJobResult = { workspaces: 0, reminders: 0, digests: 0, digestErrors: 0, finished: true };
  const startOfToday = new Date(`${today}T00:00:00+05:30`);

  for (;;) {
    if (Date.now() - started > budgetMs) {
      result.finished = false;
      break;
    }
    // Workspaces the job hasn't handled today, oldest first.
    const batch = await prisma.workspace.findMany({
      where: { OR: [{ dailyJobAt: null }, { dailyJobAt: { lt: startOfToday } }] },
      orderBy: { dailyJobAt: { sort: "asc", nulls: "first" } },
      take: 20,
    });
    if (batch.length === 0) break;

    for (const ws of batch) {
      if (Date.now() - started > budgetMs) {
        result.finished = false;
        break;
      }
      let reminders: Awaited<ReturnType<typeof syncNotifications>> = [];
      try {
        reminders = await syncNotifications(ws, today);
      } catch (e) {
        console.error("[daily] sync failed", ws.id, e);
        // Mark it handled anyway so one bad workspace can't stall the queue.
        await prisma.workspace.update({ where: { id: ws.id }, data: { dailyJobAt: new Date() } });
        continue;
      }
      await prisma.workspace.update({ where: { id: ws.id }, data: { dailyJobAt: new Date() } });
      result.workspaces += 1;
      result.reminders += reminders.length;

      if (!canEmail || reminders.length === 0 || !getLimits(ws).emailDigest) continue;
      const members = await prisma.membership.findMany({
        where: { workspaceId: ws.id, digest: { not: "OFF" } },
        include: { user: true },
      });
      for (const m of members) {
        if (m.digest === "WEEKLY" && !monday) continue;
        if (m.lastDigestAt && instantToISO(m.lastDigestAt) === today) continue;
        try {
          const mail = digestEmail({
            firstName: (m.user.name ?? m.user.email).split(/[\s@]/)[0],
            workspaceName: ws.name,
            today,
            reminders,
            manageUrl: `${appUrl()}/settings/notifications`,
          });
          await sendEmail({
            to: m.user.email,
            subject: `${APP_NAME}: ${digestSummary(reminders)}${ws.name ? ` · ${ws.name}` : ""}`,
            html: mail.html,
            text: mail.text,
            idempotencyKey: `digest-${m.id}-${today}`,
          });
          await prisma.membership.update({ where: { id: m.id }, data: { lastDigestAt: new Date() } });
          result.digests += 1;
        } catch (e) {
          result.digestErrors += 1;
          console.error("[daily] digest failed", m.id, e instanceof Error ? e.message : e);
        }
      }
    }
  }
  return result;
}
