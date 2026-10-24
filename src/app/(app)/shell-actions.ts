"use server";

import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { getAuth, WORKSPACE_COOKIE } from "@/lib/auth";

export async function switchWorkspace(workspaceId: string): Promise<void> {
  const { ctx } = await getAuth();
  if (!ctx || !ctx.workspaces.some((w) => w.id === workspaceId)) return;
  (await cookies()).set(WORKSPACE_COOKIE, workspaceId, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 365,
  });
}

export interface SearchHit {
  kind: "deal" | "brand" | "invoice";
  id: string;
  title: string;
  subtitle: string;
  href: string;
}

export async function searchEverything(q: string): Promise<SearchHit[]> {
  const { ctx } = await getAuth();
  if (!ctx) return [];
  const term = q.trim().slice(0, 80);
  if (term.length < 2) return [];
  const contains = { contains: term, mode: "insensitive" as const };
  const workspaceId = ctx.workspaceId;
  const [deals, brands, invoices] = await Promise.all([
    prisma.deal.findMany({
      where: { workspaceId, OR: [{ title: contains }, { brand: { name: contains } }] },
      select: { id: true, title: true, brand: { select: { name: true } } },
      orderBy: { bookedOn: "desc" },
      take: 6,
    }),
    prisma.brand.findMany({
      where: { workspaceId, archivedAt: null, OR: [{ name: contains }, { legalName: contains }] },
      select: { id: true, name: true, kind: true },
      take: 4,
    }),
    prisma.invoice.findMany({
      where: { workspaceId, OR: [{ number: contains }, { brand: { name: contains } }] },
      select: { id: true, number: true, status: true, brand: { select: { name: true } } },
      orderBy: { issueOn: "desc" },
      take: 4,
    }),
  ]);
  return [
    ...deals.map((d) => ({
      kind: "deal" as const,
      id: d.id,
      title: d.title,
      subtitle: d.brand.name,
      href: `/deals/${d.id}`,
    })),
    ...brands.map((b) => ({
      kind: "brand" as const,
      id: b.id,
      title: b.name,
      subtitle: b.kind === "AGENCY" ? "Agency" : "Brand",
      href: `/brands/${b.id}`,
    })),
    ...invoices.map((i) => ({
      kind: "invoice" as const,
      id: i.id,
      title: i.number ?? "Draft invoice",
      subtitle: i.brand.name,
      href: `/invoices/${i.id}`,
    })),
  ];
}
