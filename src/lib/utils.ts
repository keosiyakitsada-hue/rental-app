import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
export const cn = (...inputs: ClassValue[]) => twMerge(clsx(inputs));
export const money = (n: number) =>
  new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 }).format(n);
export const today = () =>
  new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Vientiane",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
export const monthStart = () => today().slice(0, 7) + "-01";
export function subscriptionActive(
  s?: {
    status: string;
    trial_ends_at: string | null;
    current_period_end: string | null;
  } | null,
  now = Date.now(),
) {
  if (!s) return false;
  if (s.status === "trial")
    return !!s.trial_ends_at && Date.parse(s.trial_ends_at) > now;
  return (
    s.status === "active" &&
    (!s.current_period_end || Date.parse(s.current_period_end) > now)
  );
}
export function publicKeyValid(key: string) {
  if (key.startsWith("sb_publishable_")) return true;
  try {
    return JSON.parse(atob(key.split(".")[1])).role === "anon";
  } catch {
    return false;
  }
}
