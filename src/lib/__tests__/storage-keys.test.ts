import { describe, expect, it } from "vitest";
import { attachmentDisposition, s3ProviderName, s3RegionFromEndpoint, safeFileName } from "@/lib/storage-keys";

describe("storage keys", () => {
  it("reads the signing region from the endpoint", () => {
    expect(s3RegionFromEndpoint("s3.us-east-005.backblazeb2.com")).toBe("us-east-005");
    expect(s3RegionFromEndpoint("https://s3.eu-central-003.backblazeb2.com/")).toBe("eu-central-003");
    expect(s3RegionFromEndpoint("https://abc123.r2.cloudflarestorage.com")).toBe("auto");
    expect(s3RegionFromEndpoint("http://127.0.0.1:5055")).toBe("us-east-1");
  });

  it("names the provider for the privacy policy", () => {
    expect(s3ProviderName("s3.us-west-004.backblazeb2.com")).toBe("Backblaze B2");
    expect(s3ProviderName("https://abc.r2.cloudflarestorage.com")).toBe("Cloudflare R2");
    expect(s3ProviderName("https://s3.ap-south-1.amazonaws.com")).toBe("Amazon S3");
  });

  it("keeps file names safe for object keys", () => {
    expect(safeFileName("Glowkind contract (final).pdf")).toBe("Glowkind-contract-final.pdf");
    expect(safeFileName("../../etc/passwd")).toBe("....etcpasswd");
    expect(safeFileName("💸")).toBe("file");
    expect(safeFileName("a".repeat(120) + ".pdf")).toHaveLength(80);
  });

  it("downloads under the original name, including non-ASCII names", () => {
    expect(attachmentDisposition("brief.pdf")).toBe(`attachment; filename="brief.pdf"; filename*=UTF-8''brief.pdf`);
    const hindi = attachmentDisposition("अनुबंध.pdf");
    expect(hindi).toContain(`filename="______.pdf"`);
    expect(hindi).toContain(`filename*=UTF-8''${encodeURIComponent("अनुबंध.pdf")}`);
    expect(attachmentDisposition('a"b.pdf')).toContain(`filename="a_b.pdf"`);
  });
});
