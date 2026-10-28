import "server-only";
import {
  DeleteObjectCommand,
  GetObjectCommand,
  HeadObjectCommand,
  PutObjectCommand,
  S3Client,
} from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { features } from "@/lib/env";
import { attachmentDisposition, s3RegionFromEndpoint } from "@/lib/storage-keys";
import { createServiceClient } from "@/lib/supabase/server";

// Deal files (contracts, briefs) live in one private bucket. Two providers:
// any S3-compatible store (Backblaze B2, Cloudflare R2, AWS S3) when the S3_*
// keys are set, otherwise Supabase Storage. Browsers upload straight to the
// store with a short-lived signed URL, so files never pass through Vercel's
// 4.5 MB request limit, and downloads are 60-second signed links.

export { safeFileName } from "@/lib/storage-keys";

export const MAX_FILE_BYTES = 25 * 1024 * 1024;
export const ALLOWED_MIME = [
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/heic",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "application/vnd.ms-excel",
  "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
  "text/plain",
  "text/csv",
];

const UPLOAD_URL_SECONDS = 10 * 60;
const DOWNLOAD_URL_SECONDS = 60;

/** How the browser should send the file. */
export type UploadTarget =
  | { kind: "put"; url: string; headers: Record<string, string> }
  | { kind: "supabase"; bucket: string; path: string; token: string };

// ---------------------------------------------------------------- S3 / B2

let s3: S3Client | null = null;

function s3Client(): S3Client {
  const endpoint = process.env.S3_ENDPOINT!;
  s3 ??= new S3Client({
    endpoint: /^https?:\/\//.test(endpoint) ? endpoint : `https://${endpoint}`,
    region: process.env.S3_REGION || s3RegionFromEndpoint(endpoint),
    credentials: {
      accessKeyId: process.env.S3_ACCESS_KEY_ID!,
      secretAccessKey: process.env.S3_SECRET_ACCESS_KEY!,
    },
    // Path-style URLs work on B2, R2, S3 and local test servers alike.
    forcePathStyle: true,
    // Newer SDKs add CRC32 checksums by default; B2 and R2 reject or ignore
    // them, and a checksum baked into a signed upload URL breaks browser uploads.
    requestChecksumCalculation: "WHEN_REQUIRED",
    responseChecksumValidation: "WHEN_REQUIRED",
  });
  return s3;
}

const s3Bucket = () => process.env.S3_BUCKET!;

function isNotFound(e: unknown): boolean {
  const err = e as { name?: string; $metadata?: { httpStatusCode?: number } };
  return err?.name === "NotFound" || err?.name === "NoSuchKey" || err?.$metadata?.httpStatusCode === 404;
}

// ---------------------------------------------------------------- Supabase

export const SUPABASE_BUCKET = process.env.SUPABASE_BUCKET || "dulypaid-files";

let bucketReady: Promise<void> | null = null;

/** Creates the private Supabase bucket on first use, so there's no manual setup step. */
function ensureSupabaseBucket(): Promise<void> {
  bucketReady ??= (async () => {
    const supabase = createServiceClient();
    const { data } = await supabase.storage.getBucket(SUPABASE_BUCKET);
    if (data) return;
    const { error } = await supabase.storage.createBucket(SUPABASE_BUCKET, {
      public: false,
      fileSizeLimit: MAX_FILE_BYTES,
      allowedMimeTypes: ALLOWED_MIME,
    });
    if (error && !/already exists/i.test(error.message)) {
      bucketReady = null;
      throw error;
    }
  })();
  return bucketReady;
}

// ---------------------------------------------------------------- API

/** A signed target the browser uploads one file to. */
export async function createUploadTarget(path: string, mime: string): Promise<UploadTarget> {
  if (features.s3()) {
    const url = await getSignedUrl(
      s3Client(),
      new PutObjectCommand({ Bucket: s3Bucket(), Key: path, ContentType: mime }),
      { expiresIn: UPLOAD_URL_SECONDS },
    );
    return { kind: "put", url, headers: { "Content-Type": mime } };
  }
  await ensureSupabaseBucket();
  const { data, error } = await createServiceClient().storage.from(SUPABASE_BUCKET).createSignedUploadUrl(path);
  if (error || !data) throw new Error(error?.message ?? "Couldn't sign the upload");
  return { kind: "supabase", bucket: SUPABASE_BUCKET, path, token: data.token };
}

/** The stored object's size, or null when nothing was uploaded at that path. */
export async function statObject(path: string): Promise<{ size: number } | null> {
  if (features.s3()) {
    try {
      const head = await s3Client().send(new HeadObjectCommand({ Bucket: s3Bucket(), Key: path }));
      return { size: head.ContentLength ?? 0 };
    } catch (e) {
      if (isNotFound(e)) return null;
      throw e;
    }
  }
  const folder = path.slice(0, path.lastIndexOf("/"));
  const name = path.slice(path.lastIndexOf("/") + 1);
  const { data } = await createServiceClient().storage.from(SUPABASE_BUCKET).list(folder, { search: name });
  const hit = data?.find((o) => o.name === name);
  return hit ? { size: Number(hit.metadata?.size ?? 0) } : null;
}

/** A 60-second link that downloads the file under its original name. */
export async function downloadUrl(path: string, fileName: string): Promise<string> {
  if (features.s3()) {
    return getSignedUrl(
      s3Client(),
      new GetObjectCommand({ Bucket: s3Bucket(), Key: path, ResponseContentDisposition: attachmentDisposition(fileName) }),
      { expiresIn: DOWNLOAD_URL_SECONDS },
    );
  }
  const { data, error } = await createServiceClient()
    .storage.from(SUPABASE_BUCKET)
    .createSignedUrl(path, DOWNLOAD_URL_SECONDS, { download: fileName });
  if (error || !data) throw new Error(error?.message ?? "Couldn't sign the download");
  return data.signedUrl;
}

/** Deletes objects. Missing ones are fine. */
export async function removeObjects(paths: string[]): Promise<void> {
  if (!paths.length) return;
  if (features.s3()) {
    // One request per object: multi-object delete needs a checksum header that
    // not every S3-compatible store accepts.
    for (let i = 0; i < paths.length; i += 10) {
      await Promise.all(
        paths.slice(i, i + 10).map((Key) =>
          s3Client()
            .send(new DeleteObjectCommand({ Bucket: s3Bucket(), Key }))
            .catch((e) => {
              if (!isNotFound(e)) throw e;
            }),
        ),
      );
    }
    return;
  }
  const { error } = await createServiceClient().storage.from(SUPABASE_BUCKET).remove(paths);
  if (error) throw new Error(error.message);
}
