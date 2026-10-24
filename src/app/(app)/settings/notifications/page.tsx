import type { Metadata } from "next";
import { pageCtx } from "@/lib/auth";
import { features } from "@/lib/env";
import { getLimits } from "@/lib/server/plan";
import { DigestForm } from "../settings-forms";

export const metadata: Metadata = { title: "Notifications" };
export const dynamic = "force-dynamic";

export default async function NotificationSettings() {
  const ctx = await pageCtx();
  return (
    <DigestForm frequency={ctx.membership.digest} emailConfigured={features.email()} allowed={getLimits(ctx.workspace).emailDigest} />
  );
}
