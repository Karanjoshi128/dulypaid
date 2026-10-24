"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { Archive, Loader2, Mail, Pencil, Phone, Plus, RotateCcw, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Switch } from "@/components/ui/switch";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Field } from "@/components/form";
import { BrandDialog, type BrandValues } from "../brand-form";
import { deleteBrand, deleteContact, restoreBrand, saveContact } from "../actions";

export function BrandActions({ brand, archived }: { brand: BrandValues; archived: boolean }) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [pending, start] = useTransition();
  return (
    <>
      <Button variant="outline" onClick={() => setOpen(true)}>
        <Pencil /> Edit
      </Button>
      {archived ? (
        <Button
          variant="outline"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await restoreBrand(brand.id!);
              if (!res.ok) toast.error(res.error);
              else router.refresh();
            })
          }
        >
          <RotateCcw /> Restore
        </Button>
      ) : (
        <Button
          variant="outline"
          size="icon"
          aria-label="Archive brand"
          disabled={pending}
          onClick={() => {
            if (!confirm("Archive this brand? Brands with deals are archived, not deleted, so your books stay intact.")) return;
            start(async () => {
              const res = await deleteBrand(brand.id!);
              if (!res.ok) return void toast.error(res.error);
              toast.success(res.data.archived ? "Brand archived" : "Brand deleted");
              router.push("/brands");
            });
          }}
        >
          <Archive />
        </Button>
      )}
      {open && <BrandDialog open onOpenChange={setOpen} initial={brand} />}
    </>
  );
}

interface ContactValues {
  id?: string;
  name: string;
  email: string;
  phone: string;
  role: string;
  isBilling: boolean;
}

export function ContactsPanel({
  brandId,
  contacts,
  canWrite,
}: {
  brandId: string;
  contacts: (ContactValues & { id: string })[];
  canWrite: boolean;
}) {
  const [editing, setEditing] = useState<ContactValues | null>(null);
  return (
    <section className="bg-card rounded-2xl border">
      <div className="flex items-center justify-between gap-3 px-5 pt-5">
        <div>
          <h2 className="text-[0.9375rem] font-semibold tracking-tight">Contacts</h2>
          <p className="text-muted-foreground text-xs">The billing contact receives invoices and nudges.</p>
        </div>
        {canWrite && (
          <Button variant="outline" size="sm" onClick={() => setEditing({ name: "", email: "", phone: "", role: "", isBilling: contacts.length === 0 })}>
            <Plus /> Add
          </Button>
        )}
      </div>
      {contacts.length === 0 ? (
        <p className="text-muted-foreground px-5 py-6 text-sm">No contacts yet.</p>
      ) : (
        <ul className="mt-3 divide-y border-t">
          {contacts.map((c) => (
            <li key={c.id} className="flex items-start gap-3 px-5 py-3.5">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-1.5 text-sm font-medium">
                  {c.name}
                  {c.isBilling && (
                    <span className="bg-brand/10 text-brand-ink inline-flex items-center gap-1 rounded-full px-1.5 py-px text-[0.625rem] font-semibold tracking-wide uppercase">
                      <Star className="size-2.5" /> Billing
                    </span>
                  )}
                </div>
                {c.role && <div className="text-muted-foreground text-xs">{c.role}</div>}
                <div className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs">
                  {c.email && (
                    <a href={`mailto:${c.email}`} className="text-foreground/80 inline-flex items-center gap-1 break-all hover:underline">
                      <Mail className="size-3" /> {c.email}
                    </a>
                  )}
                  {c.phone && (
                    <a href={`tel:${c.phone.replace(/\s/g, "")}`} className="text-foreground/80 inline-flex items-center gap-1 hover:underline">
                      <Phone className="size-3" /> {c.phone}
                    </a>
                  )}
                </div>
              </div>
              {canWrite && (
                <Button variant="ghost" size="icon-sm" aria-label={`Edit ${c.name}`} onClick={() => setEditing(c)}>
                  <Pencil />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
      {editing && <ContactDialog brandId={brandId} initial={editing} onClose={() => setEditing(null)} />}
    </section>
  );
}

function ContactDialog({ brandId, initial, onClose }: { brandId: string; initial: ContactValues; onClose: () => void }) {
  const router = useRouter();
  const [v, setV] = useState(initial);
  const [pending, start] = useTransition();
  const set = <K extends keyof ContactValues>(k: K, val: ContactValues[K]) => setV((s) => ({ ...s, [k]: val }));
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{v.id ? "Edit contact" : "Add a contact"}</DialogTitle>
          <DialogDescription>Brand managers, marketing leads, accounts payable.</DialogDescription>
        </DialogHeader>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Name" htmlFor="cn">
            <Input id="cn" autoFocus value={v.name} onChange={(e) => set("name", e.target.value)} />
          </Field>
          <Field label="Role" htmlFor="cr" optional>
            <Input id="cr" value={v.role} onChange={(e) => set("role", e.target.value)} placeholder="Brand manager" />
          </Field>
          <Field label="Email" htmlFor="ce" optional>
            <Input id="ce" type="email" value={v.email} onChange={(e) => set("email", e.target.value)} />
          </Field>
          <Field label="Phone" htmlFor="cp" optional>
            <Input id="cp" type="tel" value={v.phone} onChange={(e) => set("phone", e.target.value)} placeholder="+91 98765 43210" />
          </Field>
          <div className="flex items-center justify-between gap-4 rounded-xl border p-3 sm:col-span-2">
            <div className="text-sm">
              <div className="font-medium">Billing contact</div>
              <p className="text-muted-foreground text-xs">Invoices and payment nudges go here.</p>
            </div>
            <Switch checked={v.isBilling} onCheckedChange={(c) => set("isBilling", c)} aria-label="Billing contact" />
          </div>
        </div>
        <DialogFooter className="sm:justify-between">
          {v.id ? (
            <Button
              variant="destructive"
              disabled={pending}
              onClick={() =>
                start(async () => {
                  const res = await deleteContact(brandId, v.id!);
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
              disabled={pending || !v.name.trim()}
              onClick={() =>
                start(async () => {
                  const res = await saveContact(brandId, {
                    id: v.id,
                    name: v.name,
                    email: v.email,
                    phone: v.phone,
                    role: v.role,
                    isBilling: v.isBilling,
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
