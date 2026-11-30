import { describe, expect, it } from "vitest";
import { operatorReadiness, type OperatorProfile, operator } from "./operator";
const configured = (): OperatorProfile => ({
  legalName: "Local test operator",
  contactEmail: "help@homora.test",
  contactPhone: "",
  address: "",
  refundPolicy: { lo: "Test policy", en: "" },
  retentionPolicy: { lo: "Test retention", en: "" },
  legalApprovedOn: "2026-12-01",
  bank: {
    name: "Local test bank",
    accountName: "Test operator",
    accountNumber: "TEST-ONLY",
    verifiedOn: "2026-12-01",
  },
});
describe("published operator and payment prerequisites", () => {
  it("keeps the unconfigured commercial flow closed", () => {
    expect(operatorReadiness(operator).payments).toBe(false);
  });
  it("does not enable payments with only receiving account details", () => {
    const config = configured();
    config.refundPolicy.lo = "";
    expect(operatorReadiness(config)).toMatchObject({
      bank: true,
      legal: false,
      payments: false,
    });
  });
  it("requires a valid contact and explicit recipient verification", () => {
    const config = configured();
    config.contactEmail = "invalid";
    expect(operatorReadiness(config).payments).toBe(false);
    config.contactEmail = "help@homora.test";
    config.bank.verifiedOn = "";
    expect(operatorReadiness(config).payments).toBe(false);
  });
  it("enables the form only with published Lao policies, operator contact and checked recipient", () => {
    expect(operatorReadiness(configured())).toMatchObject({
      legal: true,
      bank: true,
      payments: true,
    });
  });
});
