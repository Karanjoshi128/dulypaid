"use server";

import { randomBytes } from "node:crypto";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { actorName, UserError } from "@/lib/auth";
import { features } from "@/lib/env";
import { ALLOWED_MIME, createUploadTarget, MAX_FILE_BYTES, removeObjects, safeFileName, statObject } from "@/lib/server/storage";
import { assertFeature } from "@/lib/server/plan";
import { logActivity } from "@/lib/server/deal-ops";

const fileMeta = z.object({
  name: z.string().min(1).max(200),
  size: z.number().int().min(1).max(MAX_FILE_BYTES, "Files can be up to 25 MB"),
  mime: z.string().refine((m) => ALLOWED_MIME.includes(m), "Upload a PDF, image, Word, Excel or text file"),
});

export async function createUpload(dealId: string, raw: z.input<typeof fileMeta>) {
  return runAction("write", async (ctx) => {
    if (!features.storage()) throw new UserError("File storage isn't configured on this deployment.");
    assertFeature(ctx.workspace, "attachments");
    const meta = fileMeta.parse(raw);
    const deal = await prisma.deal.findFirst({ where: { id: dealId, workspaceId: ctx.workspaceId }, select: { id: true } });
    if (!deal) throw new UserError("That deal no longer exists.");
    const path = `${ctx.workspaceId}/${dealId}/${randomBytes(8).toString("hex")}-${safeFileName(meta.name)}`;
    const target = await createUploadTarget(path, meta.mime).catch(() => {
      throw new UserError("Couldn't start the upload. Try again.");
    });
    return { path, target };
  });
}

export async function confirmUpload(dealId: string, path: string, raw: z.input<typeof fileMeta>) {
  return runAction("write", async (ctx) => {
    assertFeature(ctx.workspace, "attachments");
    const meta = fileMeta.parse(raw);
    const deal = await prisma.deal.findFirst({ where: { id: dealId, workspaceId: ctx.workspaceId }, select: { id: true } });
    if (!deal) throw new UserError("That deal no longer exists.");
    if (!path.startsWith(`${ctx.workspaceId}/${dealId}/`)) throw new UserError("That upload doesn't belong here.");
    const stored = await statObject(path);
    if (!stored) throw new UserError("The upload didn't finish. Try again.");
    // A signed upload URL can't cap the size, so check what actually arrived.
    if (stored.size > MAX_FILE_BYTES || (stored.size > 0 && stored.size !== meta.size)) {
      await removeObjects([path]).catch(() => {});
      throw new UserError("That file doesn't match what was uploaded. Files can be up to 25 MB.");
    }
    await prisma.$transaction(async (tx) => {
      await tx.attachment.create({
        data: {
          workspaceId: ctx.workspaceId,
          dealId,
          name: meta.name.slice(0, 200),
          path,
          size: meta.size,
          mime: meta.mime,
          uploadedBy: actorName(ctx),
        },
      });
      await logActivity(tx, {
        workspaceId: ctx.workspaceId,
        dealId,
        actor: actorName(ctx),
        type: "file",
        message: `Attached ${meta.name}`,
      });
    });
    revalidatePath(`/deals/${dealId}`);
    return null;
  });
}

export async function deleteAttachment(attachmentId: string) {
  return runAction("write", async (ctx) => {
    const a = await prisma.attachment.findFirst({ where: { id: attachmentId, workspaceId: ctx.workspaceId } });
    if (!a) throw new UserError("That file no longer exists.");
    if (features.storage()) await removeObjects([a.path]);
    await prisma.attachment.delete({ where: { id: a.id } });
    if (a.dealId) revalidatePath(`/deals/${a.dealId}`);
    return null;
  });
}
