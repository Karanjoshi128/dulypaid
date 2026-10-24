"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { PLATFORMS } from "@/lib/labels";
import { handleSchema, id, optEmail, optHttpUrl, optText, paise, reqText } from "@/lib/validation";

const profileInput = z.object({
  publicEnabled: z.boolean(),
  handle: handleSchema,
  name: reqText(60, "Name"),
  bio: optText(600),
  niches: z.array(z.string().trim().min(1).max(30)).max(8),
  languages: z.array(z.string().trim().min(1).max(30)).max(8),
  location: optText(80),
  contactEmail: optEmail,
  avatarUrl: optHttpUrl,
});

export type ProfileInput = z.input<typeof profileInput>;

export async function saveProfile(raw: ProfileInput) {
  return runAction("write", async (ctx) => {
    const v = profileInput.parse(raw);
    if (v.handle !== ctx.workspace.handle) {
      const taken = await prisma.workspace.findUnique({ where: { handle: v.handle }, select: { id: true } });
      if (taken) throw new UserError("That handle is taken.");
    }
    await prisma.workspace.update({
      where: { id: ctx.workspaceId },
      data: {
        publicEnabled: v.publicEnabled,
        handle: v.handle,
        name: v.name,
        bio: v.bio,
        niches: [...new Set(v.niches)],
        languages: [...new Set(v.languages)],
        location: v.location,
        contactEmail: v.contactEmail,
        avatarUrl: v.avatarUrl,
      },
    });
    revalidatePath("/media-kit");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    revalidatePath(`/c/${v.handle}`);
    return null;
  });
}

const socialInput = z.object({
  id: id.optional(),
  platform: z.enum(PLATFORMS),
  handle: reqText(80, "Handle").transform((h) => h.replace(/^@/, "")),
  url: optHttpUrl,
  followers: z.number().int().min(0).max(2_000_000_000).nullable(),
  avgViews: z.number().int().min(0).max(2_000_000_000).nullable(),
  engagementBps: z.number().int().min(0).max(10_000).nullable(),
});

export type SocialInput = z.input<typeof socialInput>;

export async function saveSocial(raw: SocialInput) {
  return runAction("write", async (ctx) => {
    const v = socialInput.parse(raw);
    const data = { platform: v.platform, handle: v.handle, url: v.url, followers: v.followers, avgViews: v.avgViews, engagementBps: v.engagementBps };
    if (v.id) {
      const res = await prisma.socialProfile.updateMany({ where: { id: v.id, workspaceId: ctx.workspaceId }, data });
      if (!res.count) throw new UserError("That profile no longer exists.");
    } else {
      const count = await prisma.socialProfile.count({ where: { workspaceId: ctx.workspaceId } });
      if (count >= 12) throw new UserError("That's plenty of profiles.");
      await prisma.socialProfile.create({ data: { ...data, workspaceId: ctx.workspaceId, sortOrder: count } });
    }
    revalidatePath("/media-kit");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

export async function deleteSocial(socialId: string) {
  return runAction("write", async (ctx) => {
    await prisma.socialProfile.deleteMany({ where: { id: socialId, workspaceId: ctx.workspaceId } });
    revalidatePath("/media-kit");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

const rateInput = z.object({
  id: id.optional(),
  title: reqText(80, "Title"),
  platform: z.enum(PLATFORMS).nullable(),
  price: paise,
  note: optText(160),
});

export type RateInput = z.input<typeof rateInput>;

export async function saveRate(raw: RateInput) {
  return runAction("write", async (ctx) => {
    const v = rateInput.parse(raw);
    const data = { title: v.title, platform: v.platform, price: v.price, note: v.note };
    if (v.id) {
      const res = await prisma.rateCardItem.updateMany({ where: { id: v.id, workspaceId: ctx.workspaceId }, data });
      if (!res.count) throw new UserError("That rate no longer exists.");
    } else {
      const count = await prisma.rateCardItem.count({ where: { workspaceId: ctx.workspaceId } });
      if (count >= 20) throw new UserError("Keep the rate card to 20 lines.");
      await prisma.rateCardItem.create({ data: { ...data, workspaceId: ctx.workspaceId, sortOrder: count } });
    }
    revalidatePath("/media-kit");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

export async function deleteRate(rateId: string) {
  return runAction("write", async (ctx) => {
    await prisma.rateCardItem.deleteMany({ where: { id: rateId, workspaceId: ctx.workspaceId } });
    revalidatePath("/media-kit");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

export async function setBrandOnKit(brandId: string, show: boolean) {
  return runAction("write", async (ctx) => {
    await prisma.brand.updateMany({ where: { id: brandId, workspaceId: ctx.workspaceId }, data: { showOnMediaKit: show } });
    revalidatePath("/media-kit");
    revalidatePath(`/c/${ctx.workspace.handle}`);
    return null;
  });
}

export async function archiveInquiry(inquiryId: string) {
  return runAction("write", async (ctx) => {
    await prisma.inquiry.updateMany({ where: { id: inquiryId, workspaceId: ctx.workspaceId }, data: { status: "ARCHIVED" } });
    revalidatePath("/media-kit");
    return null;
  });
}
