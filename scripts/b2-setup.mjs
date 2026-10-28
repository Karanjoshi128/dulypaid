// One-time Backblaze B2 bucket setup for Dulypaid's deal files. Run it after
// putting the S3_* keys in .env.local:
//
//   node --env-file=.env.local scripts/b2-setup.mjs
//
// It uses B2's native API (the same key ID and application key) to:
//   1. make the bucket private,
//   2. allow browser uploads and downloads from APP_URL and localhost (CORS),
//   3. delete hidden old versions after a day, so deleted files stop costing money.
// B2's web console can't create an upload (PUT) CORS rule, hence this script.
// The key needs the writeBuckets capability: use a master application key, or a
// key created with "Allow List All Bucket Names" and read-write access.

const keyId = process.env.S3_ACCESS_KEY_ID;
const appKey = process.env.S3_SECRET_ACCESS_KEY;
const bucketName = process.env.S3_BUCKET;
if (!keyId || !appKey || !bucketName) {
  console.error("Set S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY and S3_BUCKET first (see SETUP.md).");
  process.exit(1);
}

const origins = [...new Set([process.env.APP_URL, "http://localhost:3000"].filter(Boolean).map((o) => o.replace(/\/+$/, "")))];

async function call(url, init) {
  const res = await fetch(url, init);
  const body = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${url.split("/").pop()} failed (${res.status}): ${body.message ?? JSON.stringify(body)}`);
  return body;
}

const auth = await call("https://api.backblazeb2.com/b2api/v3/b2_authorize_account", {
  headers: { Authorization: `Basic ${Buffer.from(`${keyId}:${appKey}`).toString("base64")}` },
});
const apiUrl = auth.apiInfo.storageApi.apiUrl;
const post = (op, body) =>
  call(`${apiUrl}/b2api/v3/${op}`, {
    method: "POST",
    headers: { Authorization: auth.authorizationToken, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

const { buckets } = await post("b2_list_buckets", { accountId: auth.accountId, bucketName });
const bucket = buckets?.[0];
if (!bucket) throw new Error(`No bucket named "${bucketName}" is visible to this key.`);

const updated = await post("b2_update_bucket", {
  accountId: auth.accountId,
  bucketId: bucket.bucketId,
  bucketType: "allPrivate",
  corsRules: [
    {
      corsRuleName: "dulypaid-browser",
      allowedOrigins: origins,
      allowedOperations: ["s3_put", "s3_get", "s3_head"],
      allowedHeaders: ["content-type"],
      exposeHeaders: ["etag"],
      maxAgeSeconds: 3600,
    },
  ],
  lifecycleRules: [{ fileNamePrefix: "", daysFromHidingToDeleting: 1, daysFromUploadingToHiding: null }],
});

console.log(`Bucket "${updated.bucketName}" is ${updated.bucketType}.`);
console.log(`Browser uploads allowed from: ${origins.join(", ")}`);
console.log("Deleted files are purged after 1 day.");
