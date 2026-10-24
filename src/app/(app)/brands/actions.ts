"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { runAction } from "@/lib/action";
import { UserError } from "@/lib/auth";
import { gstinState } from "@/lib/gst";
import { id, optEmail, optGstin, optHttpUrl, optPan, optText, reqText, stateCode } from "@/lib/validation";

const brandInput = z.object({
  id: id.optional(),
  name: reqText(120, "Brand name"),
  kind: z.enum(["BRAND", "AGENCY"]),
  legalName: optText(160),
  gstin: optGstin,
  pan: optPan,
  stateCode,
  address: optText(400),
  city: optText(80),
  pincode: z
    .string()
    .nullish()
    .transform((v) => (v ? v.trim() : null))
    .refine((v) => v === null || /^\d{6}$/.test(v), "PIN codes have 6 digits"),
  website: optHttpUrl,
  industry: optText(80),
  paymentTermsDays: z.number().int().min(0).max(365).nullable(),
  notes: optText(4000),
  showOnMediaKit: z.boolean(),
});

export type BrandInput = z.input<typeof brandInput>;

export async function saveBrand(raw: BrandInput) {
  return runAction("write", async (ctx) => {
    const v = brandInput.parse(raw);
    // A GSTIN's first two digits are the state: trust it over a mismatched pick.
    const fromGstin = gstinState(v.gstin);
    const data = { ...v, stateCode: fromGstin ?? v.stateCode, id: undefined };
    const dupe = await prisma.brand.findFirst({
      where: {
        workspaceId: ctx.workspaceId,
        name: { equals: v.name, mode: "insensitive" },
        ...(v.id ? { NOT: { id: v.id } } : {}),
      },
      select: { id: true },
    });
    if (dupe) throw new UserError("You already have a brand with that name.");
    let brandId: string;
    if (v.id) {
      const ok = await prisma.brand.findFirst({ where: { id: v.id, workspaceId: ctx.workspaceId }, select: { id: true } });
      if (!ok) throw new UserError("That brand no longer exists.");
      await prisma.brand.update({ where: { id: v.id }, data });
      brandId = v.id;
    } else {
      brandId = (await prisma.brand.create({ data: { ...data, workspaceId: ctx.workspaceId } })).id;
    }
    revalidatePath("/brands");
    revalidatePath(`/brands/${brandId}`);
    return { id: brandId };
  });
}

export async function deleteBrand(brandId: string) {
  return runAction("write", async (ctx) => {
    const b = await prisma.brand.findFirst({
      where: { id: brandId, workspaceId: ctx.workspaceId },
      select: { id: true, _count: { select: { deals: true, invoices: true } } },
    });
    if (!b) throw new UserError("That brand no longer exists.");
    if (b._count.deals || b._count.invoices) {
      await prisma.brand.update({ where: { id: brandId }, data: { archivedAt: new Date() } });
      revalidatePath("/brands");
      return { archived: true };
    }
    await prisma.brand.delete({ where: { id: brandId } });
    revalidatePath("/brands");
    return { archived: false };
  });
}

export async function restoreBrand(brandId: string) {
  return runAction("write", async (ctx) => {
    await prisma.brand.updateMany({ where: { id: brandId, workspaceId: ctx.workspaceId }, data: { archivedAt: null } });
    revalidatePath("/brands");
    revalidatePath(`/brands/${brandId}`);
    return null;
  });
}

const contactInput = z.object({
  id: id.optional(),
  name: reqText(120, "Name"),
  email: optEmail,
  phone: z
    .string()
    .nullish()
    .transform((v) => (v ? v.trim() : null))
    .refine((v) => v === null || /^[+\d][\d\s-]{6,18}$/.test(v), "Enter a valid phone number"),
  role: optText(80),
  isBilling: z.boolean(),
});

export async function saveContact(brandId: string, raw: z.input<typeof contactInput>) {
  return runAction("write", async (ctx) => {
    const v = contactInput.parse(raw);
    const brand = await prisma.brand.findFirst({ where: { id: brandId, workspaceId: ctx.workspaceId }, select: { id: true } });
    if (!brand) throw new UserError("That brand no longer exists.");
    await prisma.$transaction(async (tx) => {
      if (v.isBilling) {
        await tx.brandContact.updateMany({ where: { brandId }, data: { isBilling: false } });
      }
      const data = { name: v.name, email: v.email, phone: v.phone, role: v.role, isBilling: v.isBilling };
      if (v.id) {
        const updated = await tx.brandContact.updateMany({ where: { id: v.id, brandId }, data });
        if (!updated.count) throw new UserError("That contact no longer exists.");
      } else {
        await tx.brandContact.create({ data: { ...data, brandId } });
      }
    });
    revalidatePath(`/brands/${brandId}`);
    return null;
  });
}

export async function deleteContact(brandId: string, contactId: string) {
  return runAction("write", async (ctx) => {
    const brand = await prisma.brand.findFirst({ where: { id: brandId, workspaceId: ctx.workspaceId }, select: { id: true } });
    if (!brand) throw new UserError("That brand no longer exists.");
    await prisma.brandContact.deleteMany({ where: { id: contactId, brandId } });
    revalidatePath(`/brands/${brandId}`);
    return null;
  });
}
