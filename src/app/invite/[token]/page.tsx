import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { getAuth, ROLE_HINT, ROLE_LABEL } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { AcceptInviteButton } from "./accept-button";

export const metadata: Metadata = { title: "Invitation", robots: { index: false } };
export const dynamic = "force-dynamic";

export default async function InvitePage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const auth = await getAuth();
  if (!auth.email) redirect(`/login?next=${encodeURIComponent(`/invite/${token}`)}`);

  const invite = await prisma.invite.findUnique({ where: { token }, include: { workspace: { select: { name: true } } } });
  const problem = !invite
    ? "This invite link isn't valid. Ask for a new one."
    : invite.acceptedAt
      ? "This invite has already been used."
      : invite.expiresAt < new Date()
        ? "This invite has expired. Ask for a new one."
        : invite.email !== auth.email
          ? `This invite is for ${invite.email}, but you're signed in as ${auth.email}. Sign out and sign in with the invited email.`
          : null;

  return (
    <AuthShell
      eyebrow={
        <>
          <span className="tally text-brand" />
          Invitation
        </>
      }
      title={
        invite && !problem ? (
          <>
            Join <em>{invite.workspace.name}.</em>
          </>
        ) : (
          <>
            Hmm, this link <em>won&apos;t work.</em>
          </>
        )
      }
      description={
        invite && !problem
          ? `You've been invited as ${ROLE_LABEL[invite.role]}. ${ROLE_HINT[invite.role]}`
          : problem
      }
    >
      {invite && !problem ? (
        <AcceptInviteButton token={token} />
      ) : (
        <div className="flex flex-wrap gap-2">
          <Button render={<Link href="/dashboard" />} variant="outline">
            Go to my dashboard
          </Button>
          <form action="/logout" method="post">
            <Button type="submit" variant="ghost">
              Sign out
            </Button>
          </form>
        </div>
      )}
    </AuthShell>
  );
}
