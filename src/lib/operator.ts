import profile from "../config/operator.json";
export type OperatorProfile = typeof profile;
export const operator = profile;
export const LEGAL_VERSION = "2026-12-01";
const text = (value: string) => value.trim().length > 0;
const date = (value: string) =>
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;
export function operatorReadiness(config: OperatorProfile) {
  const contact =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(config.contactEmail) ||
    /^\+?[\d ()-]{7,30}$/.test(config.contactPhone);
  const identity = text(config.legalName) && contact;
  const policies =
    text(config.refundPolicy.lo) && text(config.retentionPolicy.lo);
  const legal = identity && policies && date(config.legalApprovedOn);
  const bank =
    [
      config.bank.name,
      config.bank.accountName,
      config.bank.accountNumber,
    ].every(text) && date(config.bank.verifiedOn);
  return { identity, contact, policies, legal, bank, payments: legal && bank };
}
export const readiness = operatorReadiness(operator);
