"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { todayISO } from "@/lib/dates";
import { features } from "@/lib/env";
import { sendEmail } from "@/lib/server/email";
import { digestEmail } from "@/lib/server/email-templates";
import { syncNotifications } from "@/lib/server/notifications";
import { digestSummary } from "@/lib/reminders";
import { appUrl, APP_NAME } from "@/lib/brand";

export async function markRead(id: string, read = true) {
  return runAction("read", async (ctx) => {
    await prisma.notification.updateMany({
      where: { id, workspaceId: ctx.workspaceId },
      data: { readAt: read ? new Date() : null },
    });
    revalidatePath("/reminders");
    return null;
  });
}

export async function markAllRead(category?: string) {
  return runAction("read", async (ctx) => {
    const cat = z.enum(["OVERDUE", "PAYMENT", "TAX", "CAMPAIGN"]).optional().parse(category || undefined);
    await prisma.notification.updateMany({
      where: { workspaceId: ctx.workspaceId, resolvedAt: null, readAt: null, ...(cat ? { category: cat } : {}) },
      data: { readAt: new Date() },
    });
    revalidatePath("/reminders");
    return null;
  });
}

export async function refreshReminders() {
  return runAction("read", async (ctx) => {
    const list = await syncNotifications(ctx.workspace);
    revalidatePath("/reminders");
    return { count: list.length };
  });
}

/** Sends today's digest to the signed-in member right now, to preview it. */
export async function sendTestDigest() {
  return runAction("read", async (ctx) => {
    if (!features.email()) throw new UserError("Digest emails aren't available yet. Your reminders are all here in the app.");
    const reminders = await syncNotifications(ctx.workspace);
    if (reminders.length === 0) throw new UserError("Nothing to remind you about today, so there's no digest to send.");
    const today = todayISO();
    const mail = digestEmail({
      firstName: (ctx.user.name ?? ctx.email).split(/[\s@]/)[0],
      workspaceName: ctx.workspace.name,
      today,
      reminders,
      manageUrl: `${appUrl()}/settings/notifications`,
    });
    await sendEmail({
      to: ctx.email,
      subject: `${APP_NAME}: ${digestSummary(reminders)}`,
      html: mail.html,
      text: mail.text,
    });
    return { to: ctx.email };
  });
}
