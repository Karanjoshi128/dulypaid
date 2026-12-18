import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { MarkImage } from "@/components/brand/mark-image";
import { APP_NAME, WORDMARK } from "@/lib/brand";

export const alt = "Creator media kit";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

// Studio colours, fixed: next/og has no CSS variables.
const C = { cream: "#fbf3e8", card: "#fffdf9", ink: "#25170e", muted: "#6f5f53", pink: "#ff4f8b", mari: "#ffb21e", pinkInk: "#c2185b" };

const compact = new Intl.NumberFormat("en-IN", { notation: "compact", maximumFractionDigits: 1 });

function initials(name: string): string {
  const words = name.trim().split(/\s+/).filter(Boolean);
  return (words.length > 1 ? words[0][0] + words[1][0] : (words[0] ?? name).slice(0, 2)).toUpperCase();
}

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const ws = await prisma.workspace.findUnique({
    where: { handle: handle.toLowerCase() },
    select: { name: true, publicEnabled: true, niches: true, location: true, socials: { select: { platform: true, followers: true } } },
  });
  const name = ws?.publicEnabled ? ws.name : APP_NAME;
  const reach = ws?.publicEnabled ? ws.socials.reduce((s, x) => s + (x.followers ?? 0), 0) : 0;
  const niches = ws?.publicEnabled ? [ws.niches.slice(0, 3).join(", "), ws.location].filter(Boolean).join(" · ") : "";

  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", flexDirection: "column", background: C.cream, color: C.ink, position: "relative" }}>
        {/* The band, as on the page. */}
        <div style={{ display: "flex", height: 230, background: `linear-gradient(160deg, ${C.pink}, ${C.mari})`, padding: "36px 56px", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div style={{ display: "flex", fontSize: 24, fontWeight: 700, letterSpacing: 3, textTransform: "uppercase" }}>Media kit</div>
          <div style={{ display: "flex", alignItems: "center", gap: 12, fontSize: 30, fontWeight: 700, marginTop: -6 }}>
            <MarkImage size={42} />
            {WORDMARK.join("")}
          </div>
        </div>
        <div
          style={{
            position: "absolute",
            left: 56,
            top: 150,
            width: 168,
            height: 168,
            borderRadius: 48,
            background: C.ink,
            border: `8px solid ${C.cream}`,
            color: C.card,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            fontSize: 64,
            fontWeight: 700,
            transform: "rotate(-4deg)",
          }}
        >
          {initials(name)}
        </div>
        <div style={{ display: "flex", flex: 1, alignItems: "flex-end", justifyContent: "space-between", padding: "0 56px 56px", gap: 48 }}>
          <div style={{ display: "flex", flexDirection: "column", maxWidth: 760 }}>
            <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -3, lineHeight: 1 }}>{name}</div>
            {niches && <div style={{ fontSize: 32, color: C.muted, marginTop: 18 }}>{niches}</div>}
          </div>
          {reach > 0 && (
            <div style={{ display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
              <div style={{ fontSize: 72, fontWeight: 700, letterSpacing: -2, color: C.pinkInk, lineHeight: 1 }}>{compact.format(reach)}</div>
              <div style={{ fontSize: 24, color: C.muted, marginTop: 8 }}>followers across platforms</div>
            </div>
          )}
        </div>
      </div>
    ),
    size,
  );
}
