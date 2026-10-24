import type { Metadata } from "next";
import { pageCtx } from "@/lib/auth";
import { NameForm } from "../settings-forms";

export const metadata: Metadata = { title: "Profile" };
export const dynamic = "force-dynamic";

export default async function ProfileSettings() {
  const ctx = await pageCtx();
  return <NameForm name={ctx.user.name ?? ""} email={ctx.email} />;
}
