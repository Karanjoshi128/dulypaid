"use client";

import { useEffect, useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { ArrowRight, Check, Loader2, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Field, NativeSelect, PercentInput, SegmentedControl } from "@/components/form";
import { STATES } from "@/lib/gst";
import { TDS_PRESETS } from "@/lib/finance";
import { acceptInvite, createWorkspace, handleAvailable, suggestHandle } from "./actions";

export function OnboardingForm({
  defaultName,
  invites,
}: {
  defaultName: string;
  invites: { token: string; workspaceName: string; role: string }[];
}) {
  const [name, setName] = useState(defaultName);
  const [handle, setHandle] = useState("");
  const [handleTouched, setHandleTouched] = useState(false);
  const [handleState, setHandleState] = useState<{ ok: boolean; message?: string } | null>(null);
  const [stateCode, setStateCode] = useState("");
  const [gst, setGst] = useState<"yes" | "no">("no");
  const [hasManager, setHasManager] = useState(false);
  const [agencyBps, setAgencyBps] = useState(0);
  const [agencyName, setAgencyName] = useState("");
  const [tds, setTds] = useState("PROFESSIONAL_10");
  const [pending, start] = useTransition();
  const router = useRouter();
  const seq = useRef(0);
  const checkTimer = useRef<number | undefined>(undefined);

  // Suggest a handle from the name until the person edits it themselves.
  useEffect(() => {
    if (handleTouched || name.trim().length < 2) return;
    const n = ++seq.current;
    const t = setTimeout(async () => {
      const h = await suggestHandle(name);
      if (n === seq.current) {
        setHandle(h);
        setHandleState({ ok: true });
      }
    }, 350);
    return () => clearTimeout(t);
  }, [name, handleTouched]);

  function onHandleChange(value: string) {
    setHandleTouched(true);
    setHandle(value);
    window.clearTimeout(checkTimer.current);
    if (!value) return setHandleState(null);
    const n = ++seq.current;
    checkTimer.current = window.setTimeout(async () => {
      const res = await handleAvailable(value);
      if (n === seq.current) setHandleState(res);
    }, 300);
  }

  function submit() {
    start(async () => {
      const res = await createWorkspace({
        name,
        handle,
        stateCode: stateCode || null,
        gstRegistered: gst === "yes",
        agencyFeePercent: hasManager ? agencyBps / 100 : 0,
        agencyName: hasManager ? agencyName.trim() || null : null,
        tdsPreset: tds,
      });
      if (!res.ok) {
        toast.error(res.error);
        return;
      }
      router.push("/dashboard?welcome=1");
      router.refresh();
    });
  }

  return (
    <div className="space-y-8">
      {invites.length > 0 && (
        <div className="space-y-2">
          <div className="label-caps">You&apos;ve been invited</div>
          {invites.map((i) => (
            <div key={i.token} className="bg-card flex items-center gap-3 rounded-[18px] border-[1.5px] p-3">
              <div className="min-w-0 flex-1">
                <div className="truncate text-sm font-bold">{i.workspaceName}</div>
                <div className="text-muted-foreground text-xs">as {i.role.toLowerCase()}</div>
              </div>
              <Button
                size="sm"
                disabled={pending}
                onClick={() =>
                  start(async () => {
                    const res = await acceptInvite(i.token);
                    if (!res.ok) return void toast.error(res.error);
                    router.push("/dashboard");
                    router.refresh();
                  })
                }
              >
                Join
              </Button>
            </div>
          ))}
          <p className="text-muted-foreground pt-2 text-xs">Or set up your own workspace below.</p>
        </div>
      )}

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          submit();
        }}
      >
        <Field label="Your creator name" htmlFor="name" hint="How brands know you. You can change it later.">
          <Input id="name" required autoFocus value={name} onChange={(e) => setName(e.target.value)} placeholder="Aanya Kapoor" />
        </Field>

        <Field
          label="Public handle"
          htmlFor="handle"
          error={handleState && !handleState.ok ? handleState.message ?? "Not available" : null}
          hint="Your media kit lives at /c/your-handle."
        >
          <div className="relative">
            <span className="text-muted-foreground pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-sm">/c/</span>
            <Input
              id="handle"
              required
              value={handle}
              onChange={(e) => onHandleChange(e.target.value.toLowerCase().replace(/[^a-z0-9-]/g, ""))}
              className="pr-8 pl-9 font-mono"
            />
            {handleState && (
              <span className="absolute top-1/2 right-3 -translate-y-1/2">
                {handleState.ok ? <Check className="text-paid size-4" /> : <X className="text-late size-4" />}
              </span>
            )}
          </div>
        </Field>

        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Your state" htmlFor="state" hint="Printed on every invoice. It decides CGST + SGST or IGST.">
            <NativeSelect id="state" required value={stateCode} onChange={(e) => setStateCode(e.target.value)}>
              <option value="">Select…</option>
              {STATES.map((s) => (
                <option key={s.code} value={s.code}>
                  {s.name}
                </option>
              ))}
            </NativeSelect>
          </Field>
          <Field label="GST registered?">
            <SegmentedControl
              value={gst}
              onChange={setGst}
              options={[
                { value: "no", label: "No" },
                { value: "yes", label: "Yes" },
              ]}
            />
          </Field>
        </div>

        <Field label="TDS brands usually deduct" htmlFor="tds" hint="Most brands deduct 10% as professional fees. Pick that if you're not sure.">
          <NativeSelect id="tds" value={tds} onChange={(e) => setTds(e.target.value)}>
            {TDS_PRESETS.filter((p) => p.id !== "CUSTOM").map((p) => (
              <option key={p.id} value={p.id}>
                {p.label}
              </option>
            ))}
          </NativeSelect>
        </Field>

        <div className="bg-card space-y-4 rounded-[18px] border-[1.5px] p-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <div id="has-manager" className="text-sm font-bold">
                I have a manager or agency
              </div>
              <p className="text-muted-foreground text-xs">We&apos;ll take their cut out of what you keep on every deal.</p>
            </div>
            <Switch checked={hasManager} onCheckedChange={setHasManager} aria-labelledby="has-manager" />
          </div>
          {hasManager && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field label="Their fee" htmlFor="agency" hint="Usually 10 to 20% of the deal.">
                <PercentInput id="agency" bps={agencyBps} onChange={setAgencyBps} max={50} />
              </Field>
              <Field label="Manager or agency name" htmlFor="agency-name" optional>
                <Input id="agency-name" value={agencyName} onChange={(e) => setAgencyName(e.target.value)} />
              </Field>
            </div>
          )}
        </div>

        <Button
          type="submit"
          variant="brand"
          size="xl"
          className="group shadow-pop pop-press w-full border-2 dark:border-foreground/90"
          disabled={pending || !name.trim() || !handle || !stateCode || handleState?.ok === false}
        >
          {pending ? <Loader2 className="animate-spin" /> : null}
          Go to my dashboard
          {!pending && <ArrowRight className="transition-transform group-hover:translate-x-0.5" />}
        </Button>
      </form>
    </div>
  );
}
