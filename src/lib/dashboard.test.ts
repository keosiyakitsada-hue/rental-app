import { describe, expect, it } from "vitest";
import { paymentMonth, receiptSeries, vacantRooms } from "./dashboard";

describe("dashboard financial periods", () => {
  it("assigns payments across UTC month boundaries using Laos time", () => {
    expect(paymentMonth("2026-01-31T17:00:00Z")).toBe("2026-02");
    expect(paymentMonth("2026-01-31T16:59:59Z")).toBe("2026-01");
  });
  it("totals recorded partial payments, handles year rollover and fills missing months with zero", () => {
    expect(
      receiptSeries(
        [
          { received_at: "2025-12-31T17:00:00Z", amount_lak: 300 },
          { received_at: "2026-01-12T00:00:00Z", amount_lak: 200 },
          { received_at: "2025-08-10T00:00:00Z", amount_lak: 900 },
          { received_at: "2026-03-01T00:00:00Z", amount_lak: 800 },
        ],
        "2026-02",
      ),
    ).toEqual([
      { month: "2025-09", amount: 0 },
      { month: "2025-10", amount: 0 },
      { month: "2025-11", amount: 0 },
      { month: "2025-12", amount: 0 },
      { month: "2026-01", amount: 500 },
      { month: "2026-02", amount: 0 },
    ]);
  });
  it("does not describe maintenance or reserved rooms as vacant", () => {
    expect(
      vacantRooms([
        { status: "vacant" },
        { status: "occupied" },
        { status: "maintenance" },
        { status: "reserved" },
      ]),
    ).toBe(1);
  });
});
