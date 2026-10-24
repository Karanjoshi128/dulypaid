import { NextResponse, type NextRequest } from "next/server";
import { prisma } from "@/lib/prisma";
import { getAuth } from "@/lib/auth";
import { features } from "@/lib/env";
import { createServiceClient } from "@/lib/supabase/server";
import { BUCKET } from "@/lib/server/storage";

export const dynamic = "force-dynamic";

/** Redirects a member to a 60-second signed URL for one of their workspace's files. */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const { ctx } = await getAuth();
  if (!ctx) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!features.storage()) return NextResponse.json({ error: "Storage is not configured" }, { status: 404 });
  const file = await prisma.attachment.findFirst({ where: { id, workspaceId: ctx.workspaceId } });
  if (!file) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const { data, error } = await createServiceClient()
    .storage.from(BUCKET)
    .createSignedUrl(file.path, 60, { download: file.name });
  if (error || !data) return NextResponse.json({ error: "Couldn't open the file" }, { status: 502 });
  return NextResponse.redirect(data.signedUrl);
}
