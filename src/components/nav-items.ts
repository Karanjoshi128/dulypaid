import {
  BarChart3,
  Bell,
  Building2,
  CalendarDays,
  FileText,
  Handshake,
  IdCard,
  Landmark,
  LayoutDashboard,
  Link2,
  Receipt,
  Settings2,
  Sparkles,
  Wallet,
  type LucideIcon,
} from "lucide-react";

export interface NavItem {
  label: string;
  href: string;
  icon: LucideIcon;
  group: "business" | "money" | "growth" | "system";
}

export const navItems: NavItem[] = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard, group: "business" },
  { label: "Deals", href: "/deals", icon: Handshake, group: "business" },
  { label: "Brands", href: "/brands", icon: Building2, group: "business" },
  { label: "Calendar", href: "/calendar", icon: CalendarDays, group: "business" },
  { label: "Invoices", href: "/invoices", icon: FileText, group: "money" },
  { label: "Payments", href: "/payments", icon: Wallet, group: "money" },
  { label: "Tax & GST", href: "/tax", icon: Landmark, group: "money" },
  { label: "Expenses", href: "/expenses", icon: Receipt, group: "money" },
  { label: "Reports", href: "/reports", icon: BarChart3, group: "money" },
  { label: "Affiliates", href: "/affiliates", icon: Link2, group: "growth" },
  { label: "Media kit", href: "/media-kit", icon: IdCard, group: "growth" },
  { label: "Reminders", href: "/reminders", icon: Bell, group: "system" },
  { label: "Settings", href: "/settings", icon: Settings2, group: "system" },
];

export const navGroups: { key: NavItem["group"]; label: string }[] = [
  { key: "business", label: "Business" },
  { key: "money", label: "Money" },
  { key: "growth", label: "Growth" },
  { key: "system", label: "Workspace" },
];

/**
 * The Studio navigation: six top-level sections. Sections with more than one
 * page show their pages as pill tabs under the top bar. Reminders sit behind
 * the bell, Settings behind the avatar.
 */
export interface NavSection {
  key: "home" | "deals" | "money" | "tax" | "brands" | "growth";
  label: string;
  href: string;
  icon: LucideIcon;
  tabs?: { label: string; href: string }[];
}

export const navSections: NavSection[] = [
  { key: "home", label: "Home", href: "/dashboard", icon: LayoutDashboard },
  {
    key: "deals",
    label: "Deals",
    href: "/deals",
    icon: Handshake,
    tabs: [
      { label: "All deals", href: "/deals" },
      { label: "Calendar", href: "/calendar" },
    ],
  },
  {
    key: "money",
    label: "Money",
    href: "/invoices",
    icon: Wallet,
    tabs: [
      { label: "Invoices", href: "/invoices" },
      { label: "Payments", href: "/payments" },
      { label: "Expenses", href: "/expenses" },
      { label: "Reports", href: "/reports" },
    ],
  },
  { key: "tax", label: "Tax", href: "/tax", icon: Landmark },
  { key: "brands", label: "Brands", href: "/brands", icon: Building2 },
  {
    key: "growth",
    label: "Growth",
    href: "/media-kit",
    icon: Sparkles,
    tabs: [
      { label: "Media kit", href: "/media-kit" },
      { label: "Affiliates", href: "/affiliates" },
    ],
  },
];

/** The section a path belongs to, if any. */
export function sectionFor(pathname: string): NavSection | undefined {
  return navSections.find((s) =>
    s.tabs ? s.tabs.some((t) => isActive(pathname, t.href)) : isActive(pathname, s.href),
  );
}

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
