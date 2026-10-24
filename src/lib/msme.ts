// MSMED Act s.16: a buyer who pays a registered micro or small enterprise late
// owes compound interest with monthly rests at three times the RBI bank rate,
// from the day after the due date. The bank rate is a workspace setting.

import { diffDays } from "@/lib/dates";

/** Approximate interest in paise owed on `principal` from `dueOn` to `today`. */
export function msmeInterest(
  principal: number,
  dueOn: string,
  today: string,
  bankRateBps: number,
): number {
  const days = diffDays(today, dueOn);
  if (principal <= 0 || days <= 0 || bankRateBps <= 0) return 0;
  const monthly = (3 * bankRateBps) / 10_000 / 12;
  const months = Math.floor(days / 30);
  const rest = days - months * 30;
  const factor = Math.pow(1 + monthly, months) * (1 + (monthly * rest) / 30);
  return Math.round(principal * (factor - 1));
}

/** Annual MSME interest rate in bps (3× the bank rate). */
export function msmeAnnualBps(bankRateBps: number): number {
  return bankRateBps * 3;
}
