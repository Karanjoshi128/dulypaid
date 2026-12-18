"use client";

import { createContext, useContext, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, ExternalLink, Loader2, Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field, MoneyInput, NativeSelect } from "@/components/form";
import { PlatformIcon } from "@/components/platform-icons";
import { BrandMonogram, StatusPill } from "@/components/bits";
import { KitBand, KitStats, kitChip, kitLine, type KitSocial } from "@/app/c/[handle]/kit-parts";
import { PLATFORM_LABEL, PLATFORMS, type PlatformId } from "@/lib/labels";
import { formatINR } from "@/lib/money";
import { archiveInquiry, deleteRate, deleteSocial, saveProfile, saveRate, saveSocial, setBrandOnKit } from "./actions";

/** Follower counts the way brands write them: 410K, 1.2M (not 4.1L). */
const compactCount = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

const splitList = (s: string) =>
  s
    .split(",")
    .map((x) => x.trim())
    .filter(Boolean);

// ------------------------------------------------------------ live preview

/** What the preview needs from the profile form, as typed (lists still comma separated). */
export interface KitDraft {
  publicEnabled: boolean;
  handle: string;
  name: string;
  niches: string;
  languages: string;
  location: string;
  avatarUrl: string;
}

const DraftContext = createContext<{ draft: KitDraft; setDraft: (d: KitDraft) => void } | null>(null);

/** Shares the profile form's unsaved values with the preview card beside it. */
export function KitDraftProvider({ initial, children }: { initial: KitDraft; children: React.ReactNode }) {
  const [draft, setDraft] = useState(initial);
  return <DraftContext.Provider value={{ draft, setDraft }}>{children}</DraftContext.Provider>;
}

/** The public page's band, name line and stats, updating as the creator types. */
export function KitPreview({ base, socials, path }: { base: string; socials: KitSocial[]; path: string }) {
  const ctx = useContext(DraftContext);
  if (!ctx) return null;
  const d = ctx.draft;
  const handle = d.handle || "your-handle";
  const line = kitLine(splitList(d.niches), d.location, splitList(d.languages));
  return (
    <section aria-labelledby="kit-preview" className="bg-card min-w-0 rounded-[22px] border-[1.5px]">
      <div className="flex items-start justify-between gap-3 px-5 pt-5 sm:px-6">
        <div className="min-w-0">
          <h2 id="kit-preview" className="font-display text-lg leading-snug font-semibold tracking-[-0.015em]">
            What brands see
          </h2>
          <p className="text-muted-foreground mt-0.5 text-xs leading-relaxed">Updates as you type. Save to publish.</p>
        </div>
        {d.publicEnabled ? (
          <StatusPill tone="paid" live>
            Live
          </StatusPill>
        ) : (
          <StatusPill tone="muted">Off</StatusPill>
        )}
      </div>
      <div className="px-5 pt-4 sm:px-6">
        <div aria-hidden className="bg-card overflow-hidden rounded-[18px] border-[1.5px]">
          <KitBand compact name={d.name || "Your name"} avatarUrl={d.avatarUrl || null} chip={kitChip(base, handle)} className="rounded-t-[16.5px]" />
          <div className="px-4 pt-10 pb-4">
            <div className="font-display truncate text-[1.375rem] leading-tight font-semibold tracking-[-0.02em]">{d.name || "Your name"}</div>
            {line && <div className="text-muted-foreground mt-0.5 line-clamp-2 text-xs font-semibold">{line}</div>}
            {socials.length > 0 ? (
              <KitStats compact socials={socials} className="mt-3" />
            ) : (
              <div className="text-muted-foreground bg-background mt-3 rounded-[14px] px-3 py-2.5 text-xs">Add a profile below to show your numbers.</div>
            )}
          </div>
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 px-5 pt-3 pb-5 text-xs sm:px-6">
        <span className="text-muted-foreground">Rates, brands and the inquiry form follow below it.</span>
        <a href={path} target="_blank" rel="noopener" className="inline-flex items-center gap-1 font-bold underline underline-offset-2">
          See it all <ExternalLink aria-hidden className="size-3" />
        </a>
      </div>
    </section>
  );
}

// ------------------------------------------------------------------ profile

export function ProfileForm({
  initial,
}: {
  initial: {
    publicEnabled: boolean;
    handle: string;
    name: string;
    bio: string;
    niches: string[];
    languages: string[];
    location: string;
    contactEmail: string;
    avatarUrl: string;
  };
}) {
  const router = useRouter();
  const preview = useContext(DraftContext);
  const [v, setV] = useState({ ...initial, niches: initial.niches.join(", "), languages: initial.languages.join(", ") });
  const [pending, start] = useTransition();
  const set = <K extends keyof typeof v>(k: K, val: (typeof v)[K]) => {
    const next = { ...v, [k]: val };
    setV(next);
    preview?.setDraft(next);
  };
  return (
    <form
      className="space-y-5"
      onSubmit={(e) => {
        e.preventDefault();
        start(async () => {
          const res = await saveProfile({
            publicEnabled: v.publicEnabled,
            handle: v.handle,
            name: v.name,
            bio: v.bio || null,
            niches: splitList(v.niches),
            languages: splitList(v.languages),
            location: v.location || null,
            contactEmail: v.contactEmail || null,
            avatarUrl: v.avatarUrl || null,
          });
          if (!res.ok) return void toast.error(res.error);
          toast.success("Media kit saved");
          router.refresh();
        });
      }}
    >
      <div className="bg-background flex items-center justify-between gap-4 rounded-[16px] p-4">
        <div>
          <div className="text-sm font-bold">Public page</div>
          <p className="text-muted-foreground text-xs">Anyone with the link can see your kit and send an inquiry. Your money data is never shown.</p>
        </div>
        <Switch checked={v.publicEnabled} onCheckedChange={(c) => set("publicEnabled", c)} aria-label="Public page on" />
      </div>
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Display name" htmlFor="mn">
          <Input id="mn" value={v.name} onChange={(e) => set("name", e.target.value)} />
        </Field>
        <Field label="Handle" htmlFor="mh" hint="Changing it breaks links you've shared.">
          <div className="relative">
            <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">/c/</span>
            <Input id="mh" value={v.handle} onChange={(e) => set("handle", e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))} className="pl-9 font-mono" />
          </div>
        </Field>
        <Field label="Bio" htmlFor="mb" className="sm:col-span-2" hint={`${v.bio.length}/600`}>
          <Textarea id="mb" rows={3} maxLength={600} value={v.bio} onChange={(e) => set("bio", e.target.value)} placeholder="Skincare, slow travel and honest reviews." />
        </Field>
        <Field label="Niches" htmlFor="mni" hint="Comma separated.">
          <Input id="mni" value={v.niches} onChange={(e) => set("niches", e.target.value)} placeholder="Skincare, Travel" />
        </Field>
        <Field label="Languages" htmlFor="ml" hint="Comma separated.">
          <Input id="ml" value={v.languages} onChange={(e) => set("languages", e.target.value)} placeholder="English, Hindi" />
        </Field>
        <Field label="Based in" htmlFor="mloc" optional>
          <Input id="mloc" value={v.location} onChange={(e) => set("location", e.target.value)} placeholder="Mumbai" />
        </Field>
        <Field label="Collab email" htmlFor="me" optional hint="Shown on the page.">
          <Input id="me" type="email" value={v.contactEmail} onChange={(e) => set("contactEmail", e.target.value)} />
        </Field>
        <Field label="Photo URL" htmlFor="mav" optional className="sm:col-span-2" hint="A square image link, e.g. from your Instagram or a hosted photo.">
          <Input id="mav" inputMode="url" value={v.avatarUrl} onChange={(e) => set("avatarUrl", e.target.value)} placeholder="https://…" />
        </Field>
      </div>
      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>
          {pending && <Loader2 className="animate-spin" />}
          Save
        </Button>
      </div>
    </form>
  );
}

// ---------------------------------------------------------------- socials

interface SocialValues {
  id?: string;
  platform: PlatformId;
  handle: string;
  url: string;
  followers: string;
  avgViews: string;
  engagement: string;
}

function SocialDialog({ initial, onClose }: { initial: SocialValues; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof SocialValues>(k: K, val: SocialValues[K]) => setV((s) => ({ ...s, [k]: val }));
  const num = (s: string) => (s ? Number(s.replace(/[^\d]/g, "")) : null);
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit profile" : "Add a profile"}</DialogTitle>
          <DialogDescription>Update the numbers every month or so: brands notice stale stats.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Platform" htmlFor="sp">
            <NativeSelect id="sp" value={v.platform} onChange={(e) => set("platform", e.target.value as PlatformId)}>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABEL[p]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="Handle" htmlFor="sh">
            <Input id="sh" value={v.handle} onChange={(e) => set("handle", e.target.value)} placeholder="@aanya.kapoor" />
          </Field>
          <Field label="Profile link" htmlFor="su" optional className="sm:col-span-2">
            <Input id="su" inputMode="url" value={v.url} onChange={(e) => set("url", e.target.value)} placeholder="https://instagram.com/…" />
          </Field>
          <Field label="Followers" htmlFor="sf">
            <Input id="sf" inputMode="numeric" value={v.followers} onChange={(e) => set("followers", e.target.value)} className="figure" placeholder="412000" />
          </Field>
          <Field label="Avg. views" htmlFor="sv" optional>
            <Input id="sv" inputMode="numeric" value={v.avgViews} onChange={(e) => set("avgViews", e.target.value)} className="figure" />
          </Field>
          <Field label="Engagement rate %" htmlFor="se" optional>
            <Input id="se" inputMode="decimal" value={v.engagement} onChange={(e) => set("engagement", e.target.value.replace(/[^\d.]/g, ""))} className="figure" placeholder="4.8" />
          </Field>
        </div>
        <DialogFooter className="sm:justify-between">
          {v.id ? (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteSocial(v.id!);
                  if (!res.ok) return void toast.error(res.error);
                  onClose();
                  router.refresh();
                })
              }
            >
              <Trash2 /> Remove
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={pending || !v.handle.trim()}
              onClick={() =>
                start(async () => {
                  const res = await saveSocial({
                    id: v.id,
                    platform: v.platform,
                    handle: v.handle,
                    url: v.url || null,
                    followers: num(v.followers),
                    avgViews: num(v.avgViews),
                    engagementBps: v.engagement ? Math.round(Number(v.engagement) * 100) : null,
                  });
                  if (!res.ok) return void toast.error(res.error);
                  onClose();
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function SocialsEditor({
  items,
}: {
  items: { id: string; platform: PlatformId; handle: string; url: string | null; followers: number | null; avgViews: number | null; engagementBps: number | null }[];
}) {
  const [editing, setEditing] = useState<SocialValues | null>(null);
  return (
    <div className="space-y-3">
      <ul className="divide-y-[1.5px] rounded-[16px] border-[1.5px]">
        {items.map((s) => (
          <li key={s.id} className="flex items-center gap-3 px-4 py-3">
            <span className="bg-background grid size-9 shrink-0 place-items-center rounded-[11px]">
              <PlatformIcon platform={s.platform} brand className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-bold">@{s.handle}</div>
              <div className="text-muted-foreground text-xs tabular-nums">
                {s.followers != null ? `${compactCount.format(s.followers)} followers` : "no follower count"}
                {s.avgViews != null ? ` · ${s.avgViews.toLocaleString("en-IN")} avg views` : ""}
                {s.engagementBps != null ? ` · ${(s.engagementBps / 100).toFixed(1)}% ER` : ""}
              </div>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${s.handle}`}
              onClick={() =>
                setEditing({
                  id: s.id,
                  platform: s.platform,
                  handle: s.handle,
                  url: s.url ?? "",
                  followers: s.followers?.toString() ?? "",
                  avgViews: s.avgViews?.toString() ?? "",
                  engagement: s.engagementBps != null ? String(s.engagementBps / 100) : "",
                })
              }
            >
              <Pencil />
            </Button>
          </li>
        ))}
        {items.length === 0 && <li className="text-muted-foreground px-4 py-6 text-sm">No profiles yet.</li>}
      </ul>
      <Button variant="outline" size="sm" onClick={() => setEditing({ platform: "INSTAGRAM", handle: "", url: "", followers: "", avgViews: "", engagement: "" })}>
        <Plus /> Add profile
      </Button>
      {editing && <SocialDialog initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

// ---------------------------------------------------------------- rate card

interface RateValues {
  id?: string;
  title: string;
  platform: PlatformId | "";
  price: number | null;
  note: string;
}

function RateDialog({ initial, onClose }: { initial: RateValues; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof RateValues>(k: K, val: RateValues[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit rate" : "Add a rate"}</DialogTitle>
          <DialogDescription>Starting prices, excluding GST. Brands see &ldquo;from&rdquo; before the amount.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="What" htmlFor="rt" className="sm:col-span-2">
            <Input id="rt" value={v.title} onChange={(e) => set("title", e.target.value)} placeholder="Instagram Reel" />
          </Field>
          <Field label="Platform" htmlFor="rp" optional>
            <NativeSelect id="rp" value={v.platform} onChange={(e) => set("platform", e.target.value as RateValues["platform"])}>
              <option value="">Any</option>
              {PLATFORMS.map((p) => (
                <option key={p} value={p}>
                  {PLATFORM_LABEL[p]}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="From" htmlFor="rpr">
            <MoneyInput id="rpr" value={v.price} onChange={(p) => set("price", p)} />
          </Field>
          <Field label="Note" htmlFor="rn" optional className="sm:col-span-2">
            <Input id="rn" value={v.note} onChange={(e) => set("note", e.target.value)} placeholder="Includes 30 days of usage rights" />
          </Field>
        </div>
        <DialogFooter className="sm:justify-between">
          {v.id ? (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteRate(v.id!);
                  if (!res.ok) return void toast.error(res.error);
                  onClose();
                  router.refresh();
                })
              }
            >
              <Trash2 /> Remove
            </Button>
          ) : (
            <span />
          )}
          <div className="flex flex-col-reverse gap-2 sm:flex-row">
            <Button variant="outline" onClick={onClose}>
              Cancel
            </Button>
            <Button
              disabled={pending || !v.title.trim()}
              onClick={() =>
                start(async () => {
                  const res = await saveRate({ id: v.id, title: v.title, platform: v.platform || null, price: v.price ?? 0, note: v.note || null });
                  if (!res.ok) return void toast.error(res.error);
                  onClose();
                  router.refresh();
                })
              }
            >
              {pending && <Loader2 className="animate-spin" />}
              Save
            </Button>
          </div>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}

export function RateCardEditor({ items }: { items: { id: string; title: string; platform: PlatformId | null; price: number; note: string | null }[] }) {
  const [editing, setEditing] = useState<RateValues | null>(null);
  return (
    <div className="space-y-3">
      <ul className="divide-y-[1.5px] divide-dashed rounded-[16px] border-[1.5px]">
        {items.map((r) => (
          <li key={r.id} className="flex items-center gap-3 px-4 py-3">
            {/* Phones: the amount drops under the title so neither gets squeezed. */}
            <div className="min-w-0 flex-1 sm:flex sm:items-center sm:gap-3">
              <div className="min-w-0 sm:flex-1">
                <div className="flex min-w-0 items-start gap-1.5 text-sm font-bold">
                  {r.platform && <PlatformIcon platform={r.platform} className="text-muted-foreground mt-0.5 size-3.5 shrink-0" />}
                  <span className="min-w-0 break-words">{r.title}</span>
                </div>
                {r.note && <div className="text-muted-foreground text-xs break-words">{r.note}</div>}
              </div>
              <span
                className={
                  r.price > 0
                    ? "figure-display mt-1 block text-[0.9375rem] sm:mt-0 sm:shrink-0"
                    : "figure-display text-muted-foreground mt-1 block text-[0.9375rem] sm:mt-0 sm:shrink-0"
                }
              >
                {r.price > 0 ? `from ${formatINR(r.price)}` : "On request"}
              </span>
            </div>
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Edit ${r.title}`}
              onClick={() => setEditing({ id: r.id, title: r.title, platform: r.platform ?? "", price: r.price, note: r.note ?? "" })}
            >
              <Pencil />
            </Button>
          </li>
        ))}
        {items.length === 0 && <li className="text-muted-foreground px-4 py-6 text-sm">No rates yet.</li>}
      </ul>
      <Button variant="outline" size="sm" onClick={() => setEditing({ title: "", platform: "INSTAGRAM", price: null, note: "" })}>
        <Plus /> Add rate
      </Button>
      {editing && <RateDialog initial={editing} onClose={() => setEditing(null)} />}
    </div>
  );
}

export function BrandToggle({ brandId, name, checked }: { brandId: string; name: string; checked: boolean }) {
  const router = useRouter();
  const [on, setOn] = useState(checked);
  const [pending, start] = useTransition();
  return (
    <label className="flex items-center gap-3 py-2.5 text-sm">
      <BrandMonogram name={name} className="size-8 rounded-[10px] text-[0.625rem]" />
      <span className="min-w-0 flex-1 truncate font-semibold">{name}</span>
      <Switch
        checked={on}
        disabled={pending}
        aria-label={`Show ${name}`}
        onCheckedChange={(c) => {
          setOn(c);
          start(async () => {
            const res = await setBrandOnKit(brandId, c);
            if (!res.ok) {
              setOn(!c);
              toast.error(res.error);
            } else router.refresh();
          });
        }}
      />
    </label>
  );
}

export function ArchiveInquiryButton({ id }: { id: string }) {
  const router = useRouter();
  const [pending, start] = useTransition();
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      aria-label="Archive inquiry"
      disabled={pending}
      onClick={() =>
        start(async () => {
          const res = await archiveInquiry(id);
          if (!res.ok) toast.error(res.error);
          else router.refresh();
        })
      }
    >
      <Archive />
    </Button>
  );
}
