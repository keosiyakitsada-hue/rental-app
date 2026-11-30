import type { OperationRows } from "./schema";

// Financial periods follow Laos time, independently of the viewer's browser.
const periodFormatter = new Intl.DateTimeFormat("en-CA", {
  timeZone: "Asia/Vientiane",
  year: "numeric",
  month: "2-digit",
});
export function paymentMonth(timestamp: string) {
  const parts = periodFormatter.formatToParts(new Date(timestamp));
  return `${parts.find((p) => p.type === "year")!.value}-${parts.find((p) => p.type === "month")!.value}`;
}
export function receiptSeries(
  payments: Pick<OperationRows["payments"], "received_at" | "amount_lak">[],
  month: string,
) {
  const [year, period] = month.split("-").map(Number);
  const months = Array.from({ length: 6 }, (_, index) => {
    const date = new Date(Date.UTC(year, period - 6 + index, 1));
    return { month: date.toISOString().slice(0, 7), amount: 0 };
  });
  const buckets = new Map(months.map((bucket) => [bucket.month, bucket]));
  for (const payment of payments) {
    const bucket = buckets.get(paymentMonth(payment.received_at));
    if (bucket) bucket.amount += payment.amount_lak;
  }
  return months;
}
export function vacantRooms<T extends { status: string }>(rooms: T[]) {
  return rooms.filter((room) => room.status === "vacant").length;
}
