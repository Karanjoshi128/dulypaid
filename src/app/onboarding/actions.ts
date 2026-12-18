"use server";

import { cookies } from "next/headers";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getAuth, UserError, WORKSPACE_COOKIE } from "@/lib/auth";
import { messageOf } from "@/lib/action";
import type { ActionResult } from "@/lib/action-result";
import { handleSchema, optText, reqText, slugify, stateCode } from "@/lib/validation";
import { tdsBpsFor, TDS_PRESETS } from "@/lib/finance";

const schema = z.object({
  name: reqText(60, "Name"),
  handle: handleSchema,
  // Every invoice needs it (place of supply), so it's asked up front.
  stateCode: stateCode.refine((v) => v !== null, "Pick your state"),
  gstRegistered: z.boolean(),
  /** 0 unless they said they have a manager or agency. */
  agencyFeePercent: z.number().min(0).max(50),
  agencyName: optText(120).optional(),
  tdsPreset: z.enum(TDS_PRESETS.map((p) => p.id) as [string, ...string[]]),
});

export type OnboardingInput = z.input<typeof schema>;

async function setWorkspaceCookie(id: string) {
  (await cookies()).set(WORKSPACE_COOKIE, id, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export async function createWorkspace(input: OnboardingInput): Promise<ActionResult<{ id: string }>> {
  try {
    const { user } = await getAuth();
    if (!user) throw new UserError("Your session has expired. Sign in again.");
    const v = schema.parse(input);
    if (await prisma.workspace.findUnique({ where: { handle: v.handle } })) {
      throw new UserError("That handle is taken. Try another.");
    }
    const ws = await prisma.$transaction(async (tx) => {
      const ws = await tx.workspace.create({
        data: {
          name: v.name,
          handle: v.handle,
          stateCode: v.stateCode,
          gstRegistered: v.gstRegistered,
          defaultAgencyFeeBps: Math.round(v.agencyFeePercent * 100),
          agencyName: v.agencyFeePercent > 0 ? (v.agencyName ?? null) : null,
          defaultTdsPreset: v.tdsPreset,
          defaultTdsBps: tdsBpsFor(v.tdsPreset, 1000),
          businessEmail: user.email,
          contactEmail: user.email,
          onboardedAt: new Date(),
        },
      });
      await tx.membership.create({
        data: { userId: user.id, workspaceId: ws.id, role: "OWNER" },
      });
      if (!user.name) {
        await tx.user.update({ where: { id: user.id }, data: { name: v.name } });
      }
      return ws;
    });
    await setWorkspaceCookie(ws.id);
    return { ok: true, data: { id: ws.id } };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}

export async function suggestHandle(name: string): Promise<string> {
  const base = slugify(name) || "creator";
  const padded = base.length < 3 ? `${base}-studio` : base;
  for (let i = 0; i < 6; i++) {
    const candidate = i === 0 ? padded : `${padded.slice(0, 26)}-${Math.floor(Math.random() * 900 + 100)}`;
    const ok = handleSchema.safeParse(candidate);
    if (ok.success && !(await prisma.workspace.findUnique({ where: { handle: candidate } }))) {
      return candidate;
    }
  }
  return `${padded.slice(0, 22)}-${Date.now().toString(36).slice(-6)}`;
}

export async function handleAvailable(handle: string): Promise<{ ok: boolean; message?: string }> {
  const parsed = handleSchema.safeParse(handle);
  if (!parsed.success) return { ok: false, message: parsed.error.issues[0]?.message };
  const taken = await prisma.workspace.findUnique({ where: { handle: parsed.data } });
  return taken ? { ok: false, message: "Taken" } : { ok: true };
}

/** Accept a pending invite addressed to the signed-in email. */
export async function acceptInvite(token: string): Promise<ActionResult<{ id: string }>> {
  try {
    const { user, email } = await getAuth();
    if (!user || !email) throw new UserError("Sign in first.");
    const invite = await prisma.invite.findUnique({ where: { token } });
    if (!invite || invite.acceptedAt) throw new UserError("This invite has already been used.");
    if (invite.expiresAt < new Date()) throw new UserError("This invite has expired. Ask for a new one.");
    if (invite.email !== email) {
      throw new UserError(`This invite is for ${invite.email}. Sign in with that email to accept it.`);
    }
    await prisma.$transaction([
      prisma.membership.upsert({
        where: { userId_workspaceId: { userId: user.id, workspaceId: invite.workspaceId } },
        update: { role: invite.role },
        create: { userId: user.id, workspaceId: invite.workspaceId, role: invite.role },
      }),
      prisma.invite.update({ where: { id: invite.id }, data: { acceptedAt: new Date() } }),
    ]);
    await setWorkspaceCookie(invite.workspaceId);
    return { ok: true, data: { id: invite.workspaceId } };
  } catch (e) {
    return { ok: false, error: messageOf(e) };
  }
}
