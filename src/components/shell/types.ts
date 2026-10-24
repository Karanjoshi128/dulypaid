export interface ShellData {
  user: { name: string | null; email: string };
  workspace: { id: string; name: string; handle: string };
  workspaces: { id: string; name: string; handle: string; role: string }[];
  roleLabel: string;
  canWrite: boolean;
  unread: number;
  overdue: number;
  isPlatformAdmin: boolean;
  planLabel: string;
  nextPayment: {
    brand: string;
    amount: number;
    dueOn: string;
    daysLeft: number;
    href: string;
  } | null;
}

export function initialsOf(name: string | null, email: string) {
  const source = name?.trim() || email.split("@")[0];
  const words = source.split(/[\s._-]+/).filter(Boolean);
  return ((words.length > 1 ? words[0][0] + words[1][0] : source.slice(0, 2)) || "?").toUpperCase();
}
