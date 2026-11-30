import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import i18n from "../lib/i18n";
import { LegalPage, SubscriptionPaymentInformation } from "./legal";
afterEach(cleanup);
beforeEach(async () => {
  await i18n.changeLanguage("en");
});
describe("reviewable legal information", () => {
  it("publishes direct terms and privacy links and accurate payment/expiry limits", () => {
    render(
      <MemoryRouter>
        <LegalPage kind="terms" />
      </MemoryRouter>,
    );
    expect(
      screen.getByRole("heading", { name: "Terms and conditions", level: 1 }),
    ).toBeVisible();
    expect(
      screen.getByRole("link", { name: "Privacy policy" }),
    ).toHaveAttribute("href", "/privacy");
    expect(screen.getByText(/Approval adds 30 days/)).toBeVisible();
    expect(screen.getByText(/no self-service account closure/)).toBeVisible();
    expect(screen.getByText(/Draft — not yet approved/)).toBeVisible();
  });
  it("states who hosts information and does not promise automatic deletion", () => {
    render(
      <MemoryRouter>
        <LegalPage kind="privacy" />
      </MemoryRouter>,
    );
    expect(screen.getByText(/Cloudflare Workers/)).toBeVisible();
    expect(
      screen.getByText(/expiry does not automatically delete/),
    ).toBeVisible();
  });
  it("shows Lao content and a visible incomplete-payment notice without inventing a recipient", async () => {
    await i18n.changeLanguage("lo");
    render(
      <MemoryRouter>
        <SubscriptionPaymentInformation />
      </MemoryRouter>,
    );
    expect(screen.getByText(/ຍັງບໍ່ເປີດຮັບຄ່າສະມາຊິກ/)).toBeVisible();
    expect(screen.queryByText("ເລກບັນຊີ")).not.toBeInTheDocument();
  });
});
