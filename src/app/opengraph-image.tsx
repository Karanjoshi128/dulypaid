import { ImageResponse } from "next/og";
import { MarkImage } from "@/components/brand/mark-image";
import { APP_NAME, WORDMARK } from "@/lib/brand";

export const alt = `${APP_NAME}: brand deals, GST invoices and TDS for Indian creators`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Studio colours, fixed: next/og has no CSS variables.
const CREAM = "#FBF3E8";
const INK = "#25170E";
const MUTED = "#6F5F53";
const PINK = "#F23D7E";
const MARI = "#FFB21E";
const LILAC = "#B9A6FF";

const HEAD = ["You make the content.", "We make sure you", "get paid."];
const KEEP = ["You keep", "₹72,000", "from ₹1,00,000 · after 20% agency and 10% TDS"];
const PILL = "45 days? Hum yaad dilayenge.";
const SUB = "Brand deals, GST invoices and TDS for Indian creators";
const WORD = WORDMARK.join("");

/**
 * A Google font cut down to the glyphs in `text`, as TTF (satori can't read
 * woff2). Returns null when offline, so the image still renders in Geist.
 */
async function googleFont(family: string, text: string): Promise<ArrayBuffer | null> {
  try {
    const css = await fetch(
      `https://fonts.googleapis.com/css2?family=${family}&text=${encodeURIComponent(text)}`,
      { signal: AbortSignal.timeout(5000) },
    ).then((r) => (r.ok ? r.text() : ""));
    const url = css.match(/src: url\((.+?)\) format\('(?:opentype|truetype)'\)/)?.[1];
    if (!url) return null;
    const res = await fetch(url, { signal: AbortSignal.timeout(5000) });
    return res.ok ? await res.arrayBuffer() : null;
  } catch {
    return null;
  }
}

export default async function OgImage() {
  const [display, displayItalic, sans] = await Promise.all([
    googleFont("Fraunces:wght@600", [HEAD[0], HEAD[1], KEEP[1], WORD].join("")),
    googleFont("Fraunces:ital,wght@1,600", HEAD[2] + WORD),
    googleFont("Plus+Jakarta+Sans:wght@700", [KEEP[0], KEEP[2], PILL, SUB].join("")),
  ]);
  const fonts = [
    display && { name: "Fraunces", data: display, weight: 600 as const, style: "normal" as const },
    displayItalic && { name: "Fraunces", data: displayItalic, weight: 600 as const, style: "italic" as const },
    sans && { name: "Jakarta", data: sans, weight: 700 as const, style: "normal" as const },
  ].filter((f) => !!f);
  const serif = display ? "Fraunces" : undefined;
  const text = sans ? "Jakarta" : undefined;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          background: CREAM,
          color: INK,
          padding: "60px 64px 60px 72px",
          fontFamily: text,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 700 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 16, fontFamily: serif, fontSize: 42, letterSpacing: -1 }}>
            <MarkImage size={52} />
            {WORDMARK[0]}
            <span style={{ fontStyle: "italic", marginLeft: -16 }}>{WORDMARK[1]}</span>
          </div>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              fontFamily: serif,
              fontSize: 64,
              letterSpacing: -2.5,
              lineHeight: 1.02,
            }}
          >
            <div>{HEAD[0]}</div>
            <div>{HEAD[1]}</div>
            <div style={{ color: PINK, fontStyle: "italic" }}>{HEAD[2]}</div>
          </div>
          <div style={{ fontSize: 24, color: MUTED }}>{SUB}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", marginLeft: "auto", width: 360 }}>
          <div
            style={{
              display: "flex",
              flexDirection: "column",
              width: 330,
              background: MARI,
              border: `3px solid ${INK}`,
              borderRadius: 28,
              boxShadow: `8px 8px 0 ${INK}`,
              padding: "24px 26px",
              transform: "rotate(4deg)",
            }}
          >
            <div style={{ fontSize: 24 }}>{KEEP[0]}</div>
            <div style={{ fontFamily: serif, fontSize: 64, letterSpacing: -1.5, lineHeight: 1.1 }}>{KEEP[1]}</div>
            <div style={{ fontSize: 18, marginTop: 6, lineHeight: 1.3 }}>{KEEP[2]}</div>
          </div>
          <div
            style={{
              display: "flex",
              marginTop: 48,
              background: LILAC,
              border: `3px solid ${INK}`,
              borderRadius: 20,
              boxShadow: `6px 6px 0 ${INK}`,
              padding: "12px 20px",
              fontSize: 22,
              whiteSpace: "nowrap",
              transform: "rotate(-4deg)",
            }}
          >
            {PILL}
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: fonts.length ? fonts : undefined },
  );
}
