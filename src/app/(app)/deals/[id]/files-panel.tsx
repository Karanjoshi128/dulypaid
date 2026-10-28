"use client";

import { useRef, useTransition } from "react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { FileText, Loader2, Lock, Paperclip, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { createClient } from "@/lib/supabase/client";
import { formatDay } from "@/lib/dates";
import { confirmUpload, createUpload, deleteAttachment } from "./file-actions";

function size(bytes: number) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
}

export function FilesPanel({
  dealId,
  files,
  canWrite,
  enabled,
  allowed,
}: {
  dealId: string;
  files: { id: string; name: string; size: number; createdAt: string }[];
  canWrite: boolean;
  enabled: boolean;
  allowed: boolean;
}) {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const [pending, start] = useTransition();

  if (!enabled) return null;

  function upload(file: File) {
    start(async () => {
      const meta = { name: file.name, size: file.size, mime: file.type || "application/octet-stream" };
      const t = toast.loading(`Uploading ${file.name}…`);
      const res = await createUpload(dealId, meta);
      if (!res.ok) return void toast.error(res.error, { id: t });
      const target = res.data.target;
      // S3-compatible stores (B2, R2) take a plain PUT to the signed URL; Supabase has its own helper.
      const failed =
        target.kind === "put"
          ? await fetch(target.url, { method: "PUT", headers: target.headers, body: file }).then(
              (r) => (r.ok ? null : `Upload failed (${r.status}). Try again.`),
              () => "Upload failed. Check your connection and try again.",
            )
          : (
              await createClient().storage.from(target.bucket).uploadToSignedUrl(target.path, target.token, file, {
                contentType: meta.mime,
              })
            ).error?.message ?? null;
      if (failed) return void toast.error(failed, { id: t });
      const done = await confirmUpload(dealId, res.data.path, meta);
      if (!done.ok) return void toast.error(done.error, { id: t });
      toast.success("Uploaded", { id: t });
      router.refresh();
    });
  }

  return (
    <section className="bg-card rounded-2xl border">
      <div className="flex items-center justify-between gap-3 px-5 pt-5 sm:px-6">
        <div>
          <h2 className="text-[0.9375rem] font-semibold tracking-tight">Files</h2>
          <p className="text-muted-foreground text-xs">Contracts, briefs, POs. Private to your workspace.</p>
        </div>
        {canWrite &&
          (allowed ? (
            <>
              <input
                ref={input}
                type="file"
                className="sr-only"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.heic,.doc,.docx,.xls,.xlsx,.txt,.csv"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) upload(f);
                  e.target.value = "";
                }}
              />
              <Button variant="outline" size="sm" disabled={pending} onClick={() => input.current?.click()}>
                {pending ? <Loader2 className="animate-spin" /> : <Paperclip />} Attach
              </Button>
            </>
          ) : (
            <span className="text-muted-foreground inline-flex items-center gap-1 text-xs">
              <Lock className="size-3" /> Pro
            </span>
          ))}
      </div>
      {files.length === 0 ? (
        <p className="text-muted-foreground px-5 py-8 text-sm sm:px-6">No files yet.</p>
      ) : (
        <ul className="mt-3 divide-y border-t">
          {files.map((f) => (
            <li key={f.id} className="flex items-center gap-3 px-5 py-3 sm:px-6">
              <FileText className="text-muted-foreground size-4 shrink-0" />
              <a href={`/api/files/${f.id}`} className="min-w-0 flex-1 truncate text-sm font-medium hover:underline">
                {f.name}
              </a>
              <span className="text-muted-foreground figure hidden text-xs sm:inline">
                {size(f.size)} · {formatDay(f.createdAt.slice(0, 10))}
              </span>
              {canWrite && (
                <Button
                  variant="ghost"
                  size="icon-sm"
                  aria-label={`Delete ${f.name}`}
                  onClick={() => {
                    if (!confirm(`Delete ${f.name}?`)) return;
                    start(async () => {
                      const res = await deleteAttachment(f.id);
                      if (!res.ok) toast.error(res.error);
                      else router.refresh();
                    });
                  }}
                >
                  <Trash2 />
                </Button>
              )}
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
