import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { getAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Set up" };
export const dynamic = "force-dynamic";

export default async function OnboardingPage({
  searchParams,
}: {
  searchParams: Promise<{ new?: string }>;
}) {
  const { new: creatingAnother } = await searchParams;
  const auth = await getAuth();
  if (!auth.email || !auth.user) redirect("/login?next=/onboarding");
  // Existing members land on the dashboard unless they asked to add a workspace.
  if (auth.ctx && !creatingAnother) redirect("/dashboard");

  const invites = await prisma.invite.findMany({
    where: { email: auth.email, acceptedAt: null, expiresAt: { gt: new Date() } },
    include: { workspace: { select: { name: true } } },
  });

  return (
    <AuthShell
      art="split"
      eyebrow={
        <>
          <span className="tally text-brand" />
          {creatingAnother ? "New workspace" : "One minute of setup"}
        </>
      }
      title={
        creatingAnother ? (
          <>
            Another <em>creator?</em>
          </>
        ) : (
          <>
            Let&apos;s set up your <em>books.</em>
          </>
        )
      }
      description="Four answers and the money math on every deal is worked out for you. Everything here can be changed later in Settings."
    >
      <OnboardingForm
        defaultName={creatingAnother ? "" : auth.user.name ?? ""}
        invites={invites.map((i) => ({
          token: i.token,
          workspaceName: i.workspace.name,
          role: i.role,
        }))}
      />
    </AuthShell>
  );
}
