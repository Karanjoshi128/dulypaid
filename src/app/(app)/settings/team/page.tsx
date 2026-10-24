import type { Metadata } from "next";
import { can, pageCtx, ROLE_HINT, ROLE_LABEL } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { formatDay } from "@/lib/dates";
import { getLimits } from "@/lib/server/plan";
import { Card, InviteForm, MemberRow, RevokeInviteButton } from "../settings-forms";

export const metadata: Metadata = { title: "Team" };
export const dynamic = "force-dynamic";

export default async function TeamSettings() {
  const ctx = await pageCtx();
  const canAdmin = can(ctx.role, "admin");
  const [members, invites] = await Promise.all([
    prisma.membership.findMany({
      where: { workspaceId: ctx.workspaceId },
      include: { user: { select: { name: true, email: true } } },
      orderBy: [{ role: "asc" }, { createdAt: "asc" }],
    }),
    prisma.invite.findMany({ where: { workspaceId: ctx.workspaceId, acceptedAt: null, expiresAt: { gt: new Date() } }, orderBy: { createdAt: "desc" } }),
  ]);
  const limit = getLimits(ctx.workspace).members;

  return (
    <>
      <Card
        title="People"
        description="Bring in your manager, editor or CA. Each role sees only what it needs."
      >
        <ul className="divide-y">
          {members.map((m) => (
            <MemberRow
              key={m.id}
              isSelf={m.userId === ctx.user.id}
              canAdmin={canAdmin}
              member={{ id: m.id, name: m.user.name ?? "", email: m.user.email, role: m.role }}
            />
          ))}
        </ul>
      </Card>

      {canAdmin && (
        <Card
          title="Invite someone"
          description={Number.isFinite(limit) ? "Team members are part of Pro." : "They'll get an email with a link. It works for 14 days."}
        >
          <InviteForm roleHints={Object.fromEntries(Object.entries(ROLE_HINT).map(([k, v]) => [k, `${ROLE_LABEL[k as keyof typeof ROLE_LABEL]}: ${v}`]))} />
          {invites.length > 0 && (
            <div className="mt-6 border-t pt-4">
              <div className="label-caps mb-2">Pending</div>
              <ul className="divide-y">
                {invites.map((i) => (
                  <li key={i.id} className="flex items-center gap-3 py-2.5 text-sm">
                    <span className="min-w-0 flex-1 truncate">{i.email}</span>
                    <span className="text-muted-foreground hidden text-xs sm:inline">
                      {ROLE_LABEL[i.role]} · expires {formatDay(i.expiresAt.toISOString().slice(0, 10))}
                    </span>
                    <RevokeInviteButton id={i.id} />
                  </li>
                ))}
              </ul>
            </div>
          )}
        </Card>
      )}

      <Card title="What each role can do">
        <dl className="space-y-3 text-sm">
          {(Object.keys(ROLE_HINT) as (keyof typeof ROLE_HINT)[]).map((r) => (
            <div key={r} className="grid gap-1 sm:grid-cols-[8rem_1fr]">
              <dt className="font-medium">{ROLE_LABEL[r]}</dt>
              <dd className="text-muted-foreground">{ROLE_HINT[r]}</dd>
            </div>
          ))}
        </dl>
      </Card>
    </>
  );
}
