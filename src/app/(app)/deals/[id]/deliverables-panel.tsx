"use client";

import { useState, useTransition } from "react";
import { toast } from "sonner";
import { ChevronDown, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { DeliverablePill } from "@/components/bits";
import { PlatformIcon } from "@/components/platform-icons";
import { DateInput, Field, NativeSelect } from "@/components/form";
import { formatDayShort } from "@/lib/dates";
import {
  DELIVERABLE_STATUS_LABEL,
  DELIVERABLE_STATUSES,
  DELIVERABLE_TYPE_LABEL,
  DELIVERABLE_TYPES,
  PLATFORM_LABEL,
  PLATFORMS,
  deliverableLabel,
  type DeliverableStatusId,
  type DeliverableTypeId,
  type PlatformId,
} from "@/lib/labels";
import { cn } from "@/lib/utils";
import { addDeliverable, deleteDeliverable, updateDeliverable } from "../actions";
import { Panel } from "./deal-parts";

export interface DeliverableView {
  id: string;
  type: DeliverableTypeId;
  platform: PlatformId;
  quantity: number;
  title: string | null;
  status: DeliverableStatusId;
  draftDueOn: string | null;
  submittedOn: string | null;
  approvedOn: string | null;
  goLiveOn: string | null;
  wentLiveOn: string | null;
  liveUrl: string | null;
  notes: string | null;
}

type Draft = Omit<DeliverableView, "id"> & { id?: string };

const EMPTY: Draft = {
  type: "REEL",
  platform: "INSTAGRAM",
  quantity: 1,
  title: null,
  status: "NOT_STARTED",
  draftDueOn: null,
  submittedOn: null,
  approvedOn: null,
  goLiveOn: null,
  wentLiveOn: null,
  liveUrl: null,
  notes: null,
};

export function DeliverablesPanel({
  dealId,
  items,
  canWrite,
  defaultPlatform,
  defaultGoLive,
  today,
  tint,
}: {
  dealId: string;
  items: DeliverableView[];
  canWrite: boolean;
  defaultPlatform: PlatformId;
  defaultGoLive: string | null;
  today: string;
  /** Brand tint class (`tint-N`) for the thumbnail tiles. */
  tint: string;
}) {
  const [editing, setEditing] = useState<Draft | null>(null);
  const [pending, start] = useTransition();

  function setStatus(id: string, status: DeliverableStatusId) {
    start(async () => {
      const res = await updateDeliverable(id, { status });
      if (!res.ok) toast.error(res.error);
      else toast.success(`Marked ${DELIVERABLE_STATUS_LABEL[status].toLowerCase()}`);
    });
  }

  const liveCount = items.filter((i) => i.status === "LIVE").length;

  return (
    <Panel
      id="made"
      title="What you made"
      description={items.length === 0 ? "What you owe the brand." : `${liveCount} of ${items.length} live`}
      action={
        canWrite && (
          <Button
            variant="outline"
            size="sm"
            onClick={() => setEditing({ ...EMPTY, platform: defaultPlatform, goLiveOn: defaultGoLive })}
          >
            <Plus /> Add
          </Button>
        )
      }
    >
      {items.length === 0 ? (
        <p className="text-muted-foreground mt-4 text-sm leading-relaxed">
          No deliverables yet. Add each Reel, Story or video so draft dates and go-lives get reminders.
        </p>
      ) : (
        <ul className={cn("@container mt-4 space-y-2.5", tint)}>
          {items.map((d) => {
            const late = d.draftDueOn && d.draftDueOn < today && ["NOT_STARTED", "DRAFTING", "CHANGES"].includes(d.status);
            const label = deliverableLabel(d);
            return (
              <li key={d.id} className="bg-muted/70 flex items-center gap-3.5 rounded-2xl p-3">
                <span
                  aria-hidden
                  className="grid h-[4.5rem] w-14 shrink-0 place-items-center rounded-xl bg-linear-160 from-(--tint-bg) to-[color-mix(in_oklch,var(--tint-bg),var(--tint-fg)_24%)] text-(--tint-fg)"
                >
                  <PlatformIcon platform={d.platform} className="size-5" />
                </span>
                <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-2">
                  <div className="min-w-0 flex-1 basis-40">
                    <div className="truncate text-sm font-bold">{label}</div>
                    <div className="text-muted-foreground mt-0.5 flex flex-wrap gap-x-2.5 text-xs font-medium">
                      <span>{PLATFORM_LABEL[d.platform]}</span>
                      {d.draftDueOn && (
                        <span className={cn(late && "text-late-ink font-semibold")}>
                          Draft {formatDayShort(d.draftDueOn)}
                          {late && " · late"}
                        </span>
                      )}
                      {d.wentLiveOn ? (
                        <span>Live {formatDayShort(d.wentLiveOn)}</span>
                      ) : (
                        d.goLiveOn && <span>Goes live {formatDayShort(d.goLiveOn)}</span>
                      )}
                      {d.liveUrl && (
                        <a
                          href={d.liveUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-foreground inline-flex items-center gap-1 font-semibold underline-offset-2 hover:underline"
                        >
                          View post <ExternalLink className="size-3" />
                          <span className="sr-only">: {label} (opens in a new tab)</span>
                        </a>
                      )}
                    </div>
                  </div>
                  <div className="ml-auto flex items-center gap-1">
                    {canWrite ? (
                      <DropdownMenu>
                        <DropdownMenuTrigger
                          disabled={pending}
                          className="focus-visible:ring-ring/45 hover:bg-foreground/5 inline-flex items-center gap-0.5 rounded-full p-0.5 outline-none focus-visible:ring-3 disabled:opacity-60"
                        >
                          <span className="sr-only">Status of {label}: </span>
                          <DeliverablePill status={d.status} />
                          <ChevronDown aria-hidden className="text-muted-foreground size-3.5" />
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="end" className="w-44">
                          <DropdownMenuRadioGroup
                            value={d.status}
                            onValueChange={(s) => s !== d.status && setStatus(d.id, s as DeliverableStatusId)}
                          >
                            {DELIVERABLE_STATUSES.map((s) => (
                              <DropdownMenuRadioItem key={s} value={s}>
                                {DELIVERABLE_STATUS_LABEL[s]}
                              </DropdownMenuRadioItem>
                            ))}
                          </DropdownMenuRadioGroup>
                        </DropdownMenuContent>
                      </DropdownMenu>
                    ) : (
                      <DeliverablePill status={d.status} />
                    )}
                    {canWrite && (
                      <Button variant="ghost" size="icon-sm" aria-label={`Edit ${label}`} onClick={() => setEditing(d)}>
                        <Pencil />
                      </Button>
                    )}
                  </div>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <DeliverableDialog
        dealId={dealId}
        draft={editing}
        onClose={() => setEditing(null)}
      />
    </Panel>
  );
}

function DeliverableDialog({ dealId, draft, onClose }: { dealId: string; draft: Draft | null; onClose: () => void }) {
  const [d, setD] = useState<Draft>(draft ?? EMPTY);
  const [last, setLast] = useState(draft);
  const [pending, start] = useTransition();
  if (draft !== last) {
    setLast(draft);
    if (draft) setD(draft);
  }
  const set = <K extends keyof Draft>(k: K, v: Draft[K]) => setD((s) => ({ ...s, [k]: v }));

  function save() {
    start(async () => {
      const payload = {
        type: d.type,
        platform: d.platform,
        quantity: d.quantity,
        title: d.title,
        draftDueOn: d.draftDueOn,
        goLiveOn: d.goLiveOn,
      };
      const res = d.id
        ? await updateDeliverable(d.id, {
            ...payload,
            status: d.status,
            submittedOn: d.submittedOn,
            approvedOn: d.approvedOn,
            wentLiveOn: d.wentLiveOn,
            liveUrl: d.liveUrl,
            notes: d.notes,
          })
        : await addDeliverable(dealId, payload);
      if (!res.ok) return void toast.error(res.error);
      toast.success(d.id ? "Deliverable saved" : "Deliverable added");
      onClose();
    });
  }

  function remove() {
    if (!d.id || !confirm("Remove this deliverable?")) return;
    start(async () => {
      const res = await deleteDeliverable(d.id!);
      if (!res.ok) return void toast.error(res.error);
      toast.success("Removed");
      onClose();
    });
  }

  return (
    <Dialog open={Boolean(draft)} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{d.id ? "Edit deliverable" : "Add a deliverable"}</DialogTitle>
          <DialogDescription>Dates drive the reminders: draft due, approval follow-ups and go-live.</DialogDescription>
        </DialogHeader>
        <div className="grid grid-cols-2 gap-4">
          <Field label="Quantity" htmlFor="dq">
            <Input
              id="dq"
              inputMode="numeric"
              value={String(d.quantity)}
              onChange={(e) => set("quantity", Math.max(1, Math.min(99, Number(e.target.value.replace(/\D/g, "")) || 1)))}
              className="figure"
            />
          </Field>
          <Field label="Type" htmlFor="dt">
            <NativeSelect id="dt" value={d.type} onChange={(e) => set("type", e.target.value as DeliverableTypeId)}>
              {DELIVERABLE_TYPES.map((t) => (
                <option key={t} value={t}>
                  {DELIVERABLE_TYPE_LABEL[t][0]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Platform" htmlFor="dp">
            <NativeSelect id="dp" value={d.platform} onChange={(e) => set("platform", e.target.value as PlatformId)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABEL[p]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Label" htmlFor="dl" optional>
            <Input id="dl" value={d.title ?? ""} onChange={(e) => set("title", e.target.value || null)} placeholder="Unboxing" />
          </Field>
          <Field label="Draft due" htmlFor="ddd">
            <DateInput id="ddd" value={d.draftDueOn} onChange={(v) => set("draftDueOn", v)} />
          </Field>
          <Field label="Goes live" htmlFor="dgl">
            <DateInput id="dgl" value={d.goLiveOn} onChange={(v) => set("goLiveOn", v)} />
          </Field>
          {d.id && (
            <>
              <Field label="Status" htmlFor="ds">
                <NativeSelect id="ds" value={d.status} onChange={(e) => set("status", e.target.value as DeliverableStatusId)}>
                  {DELIVERABLE_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {DELIVERABLE_STATUS_LABEL[s]}
                    </option>
                  ))}
                </NativeSelect>
              </Field>
              <Field label="Submitted on" htmlFor="dso">
                <DateInput id="dso" value={d.submittedOn} onChange={(v) => set("submittedOn", v)} />
              </Field>
              <Field label="Approved on" htmlFor="dao">
                <DateInput id="dao" value={d.approvedOn} onChange={(v) => set("approvedOn", v)} />
              </Field>
              <Field label="Went live on" htmlFor="dwl">
                <DateInput id="dwl" value={d.wentLiveOn} onChange={(v) => set("wentLiveOn", v)} />
              </Field>
              <Field label="Live link" htmlFor="dlu" className="col-span-2" optional>
                <Input id="dlu" inputMode="url" value={d.liveUrl ?? ""} onChange={(e) => set("liveUrl", e.target.value || null)} placeholder="https://instagram.com/reel/…" />
              </Field>
              <Field label="Notes" htmlFor="dn" className="col-span-2" optional>
                <Textarea id="dn" rows={2} value={d.notes ?? ""} onChange={(e) => set("notes", e.target.value || null)} />
              </Field>
            </>
          )}
        </div>
        <DialogFooter className="sm:justify-between">
          {d.id ? (
            <Button variant="destructive" onClick={remove} disabled={pending}>
              <Trash2 /> Remove
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button onClick={save} disabled={pending}>
              {pending && <Loader2 className="animate-spin" />}
              {d.id ? "Save" : "Add deliverable"}
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
