"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { messageOf } from "@/lib/action";
import { getAuth, UserError } from "@/lib/auth";
import { platformAdmins } from "@/lib/env";
import type { ActionResult } from "@/lib/action-result";

async function requirePlatformAdmin() {
  const { email } = await getAuth();
  if (!email || !platformAdmins().includes(email)) throw new UserError("Not allowed.");
}

/** Give a workspace Pro for free for N days (0 removes it). */
export async function setComp(workspaceId: string, days: number): Promise<ActionResult> {
  try {
    await requirePlatformAdmin();
    const d = z.number().int().min(0).max(3650).parse(days);
    await prisma.workspace.update({
      where: { id: workspaceId },
      data: { compUntil: d === 0 ? null : new Date(Date.now() + d * 864e5) },
    });
    revalidatePath("/admin");
    return { ok: true, data: undefined };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}
