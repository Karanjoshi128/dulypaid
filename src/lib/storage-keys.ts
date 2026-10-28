// Pure helpers for file storage: object paths, provider regions and download
// headers. No I/O, so they're unit-tested.

/** Keeps the last 80 characters of a file name, letters, digits, dots, dashes and underscores only. */
export function safeFileName(name: string): string {
  const cleaned = name
    .normalize("NFKD")
    .replace(/[^\w.\- ]+/g, "")
    .replace(/\s+/g, "-")
    .slice(-80);
  return cleaned || "file";
}

/**
 * The region an S3-compatible endpoint signs for. Backblaze B2 puts it in the
 * host (s3.us-west-004.backblazeb2.com), Cloudflare R2 uses "auto", and
 * anything else falls back to the AWS default.
 */
export function s3RegionFromEndpoint(endpoint: string): string {
  const host = endpoint.replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
  const b2 = /^s3\.([a-z0-9-]+)\.backblazeb2\.com$/.exec(host);
  if (b2) return b2[1];
  if (host.endsWith(".r2.cloudflarestorage.com")) return "auto";
  return "us-east-1";
}

/** Content-Disposition that downloads under the original name, including non-ASCII names. */
export function attachmentDisposition(fileName: string): string {
  const ascii = fileName.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(fileName)}`;
}

/** The provider behind an S3 endpoint, for the privacy policy's list of processors. */
export function s3ProviderName(endpoint: string): string {
  const host = endpoint.replace(/^https?:\/\//, "").split("/")[0].toLowerCase();
  if (host.endsWith(".backblazeb2.com")) return "Backblaze B2";
  if (host.endsWith(".r2.cloudflarestorage.com")) return "Cloudflare R2";
  if (host.endsWith(".amazonaws.com")) return "Amazon S3";
  return "Our file storage provider";
}
