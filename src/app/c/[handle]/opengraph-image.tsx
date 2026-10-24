import { ImageResponse } from "next/og";
import { prisma } from "@/lib/prisma";
import { APP_NAME } from "@/lib/brand";

export const alt = "Creator media kit";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const compact = new Intl.NumberFormat("en-US", { notation: "compact", maximumFractionDigits: 1 });

export default async function Image({ params }: { params: Promise<{ handle: string }> }) {
  const { handle } = await params;
  const ws = await prisma.workspace.findUnique({
    where: { handle: handle.toLowerCase() },
    select: { name: true, publicEnabled: true, niches: true, location: true, socials: { select: { platform: true, followers: true } } },
  });
  const name = ws?.publicEnabled ? ws.name : APP_NAME;
  const reach = ws?.publicEnabled ? ws.socials.reduce((s, x) => s + (x.followers ?? 0), 0) : 0;
  const niches = ws?.publicEnabled ? ws.niches.slice(0, 3).join(" · ") : "";

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          background: "#F7F5F0",
          padding: "64px 72px 56px 112px",
          position: "relative",
          color: "#17140F",
        }}
      >
        <div style={{ position: "absolute", left: 64, top: 0, bottom: 0, width: 6, borderLeft: "2px solid #D9472B", borderRight: "2px solid #D9472B", opacity: 0.6 }} />
        <div style={{ display: "flex", fontSize: 24, letterSpacing: 4, color: "#6B655A", textTransform: "uppercase" }}>Media kit</div>
        <div style={{ display: "flex", flexDirection: "column" }}>
          <div style={{ fontSize: 96, fontWeight: 700, letterSpacing: -3, lineHeight: 1 }}>{name}</div>
          {niches && <div style={{ fontSize: 36, color: "#6B655A", marginTop: 20 }}>{niches}</div>}
        </div>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-end" }}>
          <div style={{ display: "flex", flexDirection: "column" }}>
            {reach > 0 && <div style={{ fontSize: 64, fontWeight: 700 }}>{compact.format(reach)}</div>}
            {reach > 0 && <div style={{ fontSize: 24, color: "#6B655A" }}>followers across platforms</div>}
          </div>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 30 }}>
            <div style={{ width: 44, height: 44, borderRadius: 12, background: "#D9472B", display: "flex" }} />
            {APP_NAME.toLowerCase()}
          </div>
        </div>
      </div>
    ),
    size,
  );
}
