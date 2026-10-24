import type { SVGProps } from "react";
import { Globe, Mic, Newspaper } from "lucide-react";
import type { PlatformId } from "@/lib/labels";

type P = SVGProps<SVGSVGElement>;

function LinkedinIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M20.45 20.45h-3.56v-5.57c0-1.33-.02-3.04-1.85-3.04-1.85 0-2.13 1.45-2.13 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.45v6.29zM5.34 7.43a2.07 2.07 0 1 1 0-4.14 2.07 2.07 0 0 1 0 4.14zM7.12 20.45H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.22.79 24 1.77 24h20.45c.98 0 1.78-.78 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  );
}

function InstagramIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 2.16c3.2 0 3.58.01 4.85.07 1.17.05 1.8.25 2.23.41.56.22.96.48 1.38.9.42.42.68.82.9 1.38.16.42.36 1.06.41 2.23.06 1.27.07 1.65.07 4.85s-.01 3.58-.07 4.85c-.05 1.17-.25 1.8-.41 2.23-.22.56-.48.96-.9 1.38-.42.42-.82.68-1.38.9-.42.16-1.06.36-2.23.41-1.27.06-1.65.07-4.85.07s-3.58-.01-4.85-.07c-1.17-.05-1.8-.25-2.23-.41a3.72 3.72 0 0 1-1.38-.9 3.72 3.72 0 0 1-.9-1.38c-.16-.42-.36-1.06-.41-2.23C2.17 15.58 2.16 15.2 2.16 12s.01-3.58.07-4.85c.05-1.17.25-1.8.41-2.23.22-.56.48-.96.9-1.38.42-.42.82-.68 1.38-.9.42-.16 1.06-.36 2.23-.41C8.42 2.17 8.8 2.16 12 2.16zm0 3.68a6.16 6.16 0 1 0 0 12.32 6.16 6.16 0 0 0 0-12.32zM12 16a4 4 0 1 1 0-8 4 4 0 0 1 0 8zm6.4-10.44a1.44 1.44 0 1 0 0 2.88 1.44 1.44 0 0 0 0-2.88z" />
    </svg>
  );
}

function YoutubeIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M23.5 6.2a3.02 3.02 0 0 0-2.12-2.14C19.5 3.55 12 3.55 12 3.55s-7.5 0-9.38.51A3.02 3.02 0 0 0 .5 6.2C0 8.08 0 12 0 12s0 3.92.5 5.8a3.02 3.02 0 0 0 2.12 2.14c1.88.51 9.38.51 9.38.51s7.5 0 9.38-.51a3.02 3.02 0 0 0 2.12-2.14C24 15.92 24 12 24 12s0-3.92-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
    </svg>
  );
}

function XIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M18.24 2.25h3.31l-7.23 8.26 8.5 11.24h-6.66l-5.21-6.82-5.97 6.82H1.67l7.73-8.84L1.25 2.25h6.83l4.71 6.23 5.45-6.23zm-1.16 17.52h1.83L7.08 4.13H5.12l11.96 15.64z" />
    </svg>
  );
}

function FacebookIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M24 12.07C24 5.41 18.63 0 12 0S0 5.4 0 12.07C0 18.1 4.39 23.1 10.13 24v-8.44H7.08v-3.49h3.04V9.41c0-3.02 1.8-4.7 4.54-4.7 1.31 0 2.68.24 2.68.24v2.97h-1.5c-1.5 0-1.96.93-1.96 1.89v2.26h3.32l-.53 3.5h-2.8V24C19.62 23.1 24 18.1 24 12.07" />
    </svg>
  );
}

function SnapchatIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12.2 1.5c2.9 0 5.2 2.2 5.4 5 .1.9 0 1.8 0 2.7.5.2 1.1-.1 1.6 0 .6.1.9.7.5 1.2-.5.5-1.6.6-2 1.2-.1.4.2.8.4 1.1 1 1.6 2.4 2.9 4.3 3.3.4.1.5.5.3.8-.6.8-2 .8-2.6 1.1-.3.4 0 1.2-.6 1.3-.9.1-1.8-.3-2.7 0-1.3.4-2.2 1.6-3.7 1.7h-.5c-1.5-.1-2.4-1.3-3.7-1.7-.9-.3-1.8.1-2.7 0-.6-.1-.3-.9-.6-1.3-.6-.3-2-.3-2.6-1.1-.2-.3-.1-.7.3-.8 1.9-.4 3.3-1.7 4.3-3.3.2-.3.5-.7.4-1.1-.4-.6-1.5-.7-2-1.2-.4-.5-.1-1.1.5-1.2.5-.1 1.1.2 1.6 0 0-.9-.1-1.8 0-2.7.2-2.8 2.5-5 5.4-5z" />
    </svg>
  );
}

function ThreadsIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M17.7 11.1c-.1 0-.2-.1-.3-.1-.2-3.2-2-5-4.9-5h-.1c-1.7 0-3.2.7-4.1 2.1l1.6 1.1c.7-1 1.7-1.2 2.5-1.2 1 0 1.8.3 2.2.9.3.4.6 1 .7 1.7-.8-.1-1.7-.2-2.6-.1-2.6.2-4.3 1.7-4.2 3.8.1 1.1.6 2 1.5 2.6.8.5 1.8.8 2.8.7 1.4-.1 2.4-.6 3.2-1.6.6-.7.9-1.7 1.1-2.9.7.4 1.2.9 1.4 1.6.5 1.1.5 3-1 4.5-1.3 1.3-2.9 1.9-5.3 1.9-2.7 0-4.7-.9-6-2.5-1.2-1.5-1.9-3.7-1.9-6.6s.6-5.1 1.9-6.6C7.6 3.8 9.6 2.9 12.3 2.9c2.7 0 4.8.9 6.1 2.5.7.8 1.2 1.8 1.5 3l1.9-.5c-.4-1.5-1-2.7-1.9-3.8C18.2 2 15.6.9 12.3.9h-.1C8.9.9 6.3 2 4.6 4.1 3 6 2.3 8.6 2.2 12c0 3.4.8 6 2.4 7.9 1.7 2.1 4.3 3.2 7.6 3.2h.1c2.9 0 5-.8 6.7-2.5 2.3-2.3 2.2-5.1 1.4-6.8-.5-1.2-1.5-2.2-2.7-2.7zm-5 4.6c-1.1.1-2.3-.4-2.3-1.5-.1-.8.6-1.8 2.6-1.9h.7c.7 0 1.4.1 2 .2-.2 2.6-1.5 3.1-3 3.2z" />
    </svg>
  );
}

function SpotifyIcon(props: P) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true" {...props}>
      <path d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm5.5 17.3a.75.75 0 0 1-1 .25c-2.85-1.74-6.43-2.13-10.65-1.17a.75.75 0 1 1-.33-1.46c4.62-1.05 8.58-.6 11.74 1.33.36.22.47.69.24 1.05zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.26-2-8.23-2.59-12.09-1.42a.94.94 0 1 1-.54-1.8c4.4-1.33 9.88-.68 13.6 1.6.44.27.58.85.32 1.3zm.13-3.4C15.18 8.3 8.75 8.08 5.03 9.21a1.13 1.13 0 1 1-.65-2.16C8.65 5.75 15.74 6 20.22 8.66a1.13 1.13 0 0 1-1.12 1.97z" />
    </svg>
  );
}

const ICONS: Partial<Record<PlatformId, (p: P) => React.ReactElement>> = {
  INSTAGRAM: InstagramIcon,
  YOUTUBE: YoutubeIcon,
  X: XIcon,
  LINKEDIN: LinkedinIcon,
  FACEBOOK: FacebookIcon,
  SNAPCHAT: SnapchatIcon,
  THREADS: ThreadsIcon,
  SPOTIFY: SpotifyIcon,
};

export const PLATFORM_COLOR: Partial<Record<PlatformId, string>> = {
  INSTAGRAM: "#e1306c",
  YOUTUBE: "#ff0033",
  X: "#111111",
  LINKEDIN: "#0a66c2",
  FACEBOOK: "#1877f2",
  SNAPCHAT: "#f7c600",
  SPOTIFY: "#1db954",
};

export function PlatformIcon({
  platform,
  className,
  brand = false,
}: {
  platform: string;
  className?: string;
  brand?: boolean;
}) {
  const Icon = ICONS[platform as PlatformId];
  const style = brand ? { color: PLATFORM_COLOR[platform as PlatformId] } : undefined;
  if (Icon) return <Icon className={className ?? "size-4"} style={style} />;
  if (platform === "BLOG") return <Newspaper className={className ?? "size-4"} aria-hidden />;
  if (platform === "SPOTIFY") return <Mic className={className ?? "size-4"} aria-hidden />;
  return <Globe className={className ?? "size-4"} aria-hidden />;
}
