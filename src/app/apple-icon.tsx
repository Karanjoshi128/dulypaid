import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", background: "#d9472b", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <svg width="132" height="132" viewBox="0 0 32 32">
          <path d="M11 6.75v18.5" stroke="#fbf6ee" strokeWidth="2.75" strokeLinecap="round" />
          <circle cx="17.25" cy="19" r="5.6" fill="none" stroke="#fbf6ee" strokeWidth="2.75" />
          <path d="M24.5 6.75v4.5" stroke="#fbf6ee" strokeOpacity="0.55" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      </div>
    ),
    size,
  );
}
