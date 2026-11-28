import { describe, it, expect } from "vitest";
import { subscriptionActive, publicKeyValid } from "./utils";
import { invoiceBalance } from "./finance";
import type { OperationRows } from "./schema";
import lo from "../locales/lo.json";
import en from "../locales/en.json";
import { canAccess } from "./workspace";
describe("account and financial boundaries", () => {
  it("expires a trial exactly at its deadline and rejects missing or invalid dates", () => {
    const end = "2026-11-28T00:00:00Z";
    const now = Date.parse(end);
    expect(
      subscriptionActive(
        { status: "trial", trial_ends_at: end, current_period_end: null },
        now - 1,
      ),
    ).toBe(true);
    expect(
      subscriptionActive(
        { status: "trial", trial_ends_at: end, current_period_end: null },
        now,
      ),
    ).toBe(false);
    expect(
      subscriptionActive(
        { status: "trial", trial_ends_at: null, current_period_end: null },
        now,
      ),
    ).toBe(false);
    expect(
      subscriptionActive(
        {
          status: "active",
          trial_ends_at: null,
          current_period_end: "invalid",
        },
        now,
      ),
    ).toBe(false);
  });
  it("preserves an active free subscription and rejects cancelled subscriptions", () => {
    expect(
      subscriptionActive({
        status: "active",
        trial_ends_at: null,
        current_period_end: null,
      }),
    ).toBe(true);
    expect(
      subscriptionActive({
        status: "cancelled",
        trial_ends_at: null,
        current_period_end: null,
      }),
    ).toBe(false);
  });
  it("accepts public keys and rejects privileged keys", () => {
    const jwt = (role: string) => "a." + btoa(JSON.stringify({ role })) + ".c";
    expect(publicKeyValid("sb_publishable_test")).toBe(true);
    expect(publicKeyValid(jwt("anon"))).toBe(true);
    expect(publicKeyValid(jwt("service_role"))).toBe(false);
    expect(publicKeyValid("sb_secret_test")).toBe(false);
  });
  it("counts only matching invoice payments and preserves legacy paid invoices", () => {
    const payments = [
      { invoice_id: "a", amount_lak: 30 },
      { invoice_id: "b", amount_lak: 999 },
    ] as OperationRows["payments"][];
    expect(
      invoiceBalance({ id: "a", total_lak: 100, status: "unpaid" }, payments),
    ).toBe(70);
    expect(
      invoiceBalance({ id: "a", total_lak: 100, status: "paid" }, []),
    ).toBe(0);
  });
  it("does not expose financial or owner routes to staff or tenants", () => {
    expect(canAccess("billing", "staff", false)).toBe(false);
    expect(canAccess("staff", "manager", false)).toBe(false);
    expect(canAccess("rooms", "staff", false)).toBe(true);
    expect(canAccess("rooms", "tenant", false)).toBe(false);
    expect(canAccess("admin", "owner", false)).toBe(false);
    expect(canAccess("admin", "owner", true)).toBe(true);
  });
  it("keeps both translation dictionaries complete", () => {
    expect(Object.keys(lo).sort()).toEqual(Object.keys(en).sort());
    expect(Object.values(lo).every(Boolean)).toBe(true);
  });
});
