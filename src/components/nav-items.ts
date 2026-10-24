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

export function isActive(pathname: string, href: string) {
  return pathname === href || pathname.startsWith(`${href}/`);
}
