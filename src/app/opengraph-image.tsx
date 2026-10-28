import { ImageResponse } from "next/og";
import { MarkImage } from "@/components/brand/mark-image";
import { APP_NAME, WORDMARK } from "@/lib/brand";

export const alt = `${APP_NAME}: brand deals, GST invoices and TDS for Indian creators`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default function OgImage() {
  const rows: [string, string, string][] = [
    ["Locked deal value", "₹1,00,000", "#17140F"],
    ["Agency fee · 20%", "−₹20,000", "#B42A1C"],
    ["TDS · 10%", "−₹8,000", "#B42A1C"],
    ["Net receivable", "₹72,000", "#17140F"],
  ];
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", background: "#F7F5F0", color: "#17140F", padding: "70px 80px 60px 120px", position: "relative" }}>
        <div style={{ position: "absolute", left: 70, top: 0, bottom: 0, width: 7, borderLeft: "2px solid #D9472B", borderRight: "2px solid #D9472B", opacity: 0.6 }} />
        <div style={{ display: "flex", flexDirection: "column", justifyContent: "space-between", width: 500 }}>
          <div style={{ display: "flex", alignItems: "center", gap: 14, fontSize: 34 }}>
            <MarkImage size={46} />
            {WORDMARK.join("")}
          </div>
          <div style={{ display: "flex", flexDirection: "column" }}>
            <div style={{ fontSize: 60, fontWeight: 700, letterSpacing: -2, lineHeight: 1.05 }}>Brand deals, payments and taxes, in one ledger.</div>
            <div style={{ fontSize: 28, color: "#6B655A", marginTop: 22 }}>For Indian creators and their managers</div>
          </div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", marginLeft: "auto", width: 460, alignSelf: "center", background: "#FFFEFB", border: "2px solid #E2DDD1", borderRadius: 24, padding: 32 }}>
          {rows.map(([k, v, c], i) => (
            <div key={k} style={{ display: "flex", justifyContent: "space-between", gap: 24, whiteSpace: "nowrap", fontSize: 25, padding: "12px 0", borderTop: i === 3 ? "2px solid #17140F" : "none", fontWeight: i === 3 ? 700 : 400 }}>
              <span style={{ color: i === 3 ? "#17140F" : "#6B655A" }}>{k}</span>
              <span style={{ color: c }}>{v}</span>
            </div>
          ))}
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 25, marginTop: 16, background: "#17140F", color: "#F7F5F0", borderRadius: 14, padding: "14px 18px" }}>
            <span>In bank</span>
            <span>₹86,400</span>
          </div>
        </div>
      </div>
    ),
    size,
  );
}
