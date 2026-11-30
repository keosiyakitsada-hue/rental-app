import { afterEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import App from "../src/app";
import { AuthProvider } from "../src/lib/auth";
import { sb } from "../src/lib/supabase";
import i18n from "../src/lib/i18n";
import {
  marker,
  password,
  verifyEmail,
  success,
  signup,
  service,
  rpc,
} from "./helpers";
// Public business configuration is synthetic in local QA. API/Auth/Storage remain real.
vi.mock("../src/config/operator.json", () => ({
  default: {
    legalName: "LOCAL QA operator",
    contactEmail: "support@homora.test",
    contactPhone: "",
    address: "",
    refundPolicy: { lo: "LOCAL QA policy", en: "LOCAL QA policy" },
    retentionPolicy: { lo: "LOCAL QA retention", en: "LOCAL QA retention" },
    legalApprovedOn: "2026-12-01",
    bank: {
      name: "LOCAL QA ONLY — no real transfers",
      accountName: "LOCAL QA operator",
      accountNumber: "TEST-ONLY",
      verifiedOn: "2026-12-01",
    },
  },
}));
afterEach(async () => {
  cleanup();
  await sb.auth.signOut();
});
function fill(
  label: string,
  value: string,
  scope: Pick<typeof screen, "getByLabelText"> = screen,
) {
  fireEvent.change(scope.getByLabelText(label, {}), {
    target: { value },
  });
}
function navigate(name: string) {
  const nav = document.querySelector(".primary-navigation") as HTMLElement;
  const target = Array.from(nav.querySelectorAll<HTMLAnchorElement>("a")).find(
    (link) => link.getAttribute("aria-label") === name,
  )!;
  const dropdown = target.closest<HTMLElement>(".top-dropdown");
  if (dropdown?.hidden)
    fireEvent.click(dropdown.parentElement!.querySelector("button")!);
  fireEvent.click(within(nav).getByRole("link", { name }));
}

async function modalSaved() {
  await waitFor(
    () => expect(screen.queryByRole("dialog")).not.toBeInTheDocument(),
    { timeout: 15000 },
  );
}
describe("React UI connected to real local Supabase services", () => {
  it("registers → confirms email → onboards → rents room → bills → receives partial payment → prints bilingual receipt → opens tenant portal", async () => {
    await i18n.changeLanguage("en");
    await sb.auth.signOut();
    const cache = new QueryClient({
      defaultOptions: {
        queries: { retry: false, staleTime: 0, refetchOnWindowFocus: false },
      },
    });
    render(
      <QueryClientProvider client={cache}>
        <MemoryRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole("link", { name: "Create account" });
    fireEvent.click(screen.getByRole("link", { name: "Create account" }));
    fill("Full name", "UI Owner");
    fill("Phone", "02055555555");
    fill("Email", `ui-owner-${marker}@homora.test`);
    fill("Password", password);
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByLabelText("Property name");
    fill("Property name", "UI First Property");
    fill("Province", "Test province");
    fill("District", "Test district");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByRole("checkbox");
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await screen.findByText(
      "Check your email to confirm your account.",
      { exact: false },
      { timeout: 15000 },
    );
    await verifyEmail(sb, `ui-owner-${marker}@homora.test`);
    try {
      await screen.findByRole(
        "heading",
        { name: "Complete setup" },
        { timeout: 15000 },
      );
    } catch (error) {
      console.error(
        "Onboarding query states",
        cache
          .getQueryCache()
          .getAll()
          .map((query) => ({
            key: query.queryKey,
            status: query.state.status,
            fetchStatus: query.state.fetchStatus,
            error: query.state.error?.message,
          })),
      );
      throw error;
    }
    fireEvent.click(screen.getByRole("button", { name: "Complete setup" }));
    await screen.findByRole(
      "heading",
      { name: "Dashboard" },
      { timeout: 15000 },
    );
    await waitFor(() =>
      expect(
        within(
          document.querySelector(".primary-navigation") as HTMLElement,
        ).getByRole("link", { name: "Dashboard" }),
      ).toHaveAttribute("aria-current", "page"),
    );
    navigate("Properties");
    fireEvent.click(await screen.findByRole("button", { name: "Add" }));
    let dialog = within(screen.getByRole("dialog"));
    fill("Property name", "UI Second Property", dialog);
    fill("Province", "Test province", dialog);
    fill("District", "Test district", dialog);
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));
    await modalSaved();
    const properties = await success(sb.from("properties").select("id,name"));
    const selected = properties.find((p) => p.name === "UI Second Property")!;
    expect(selected).toBeDefined();
    await screen.findByRole("option", {
      name: "UI Second Property",
    });
    fireEvent.change(screen.getByRole("combobox", { name: "Properties" }), {
      target: { value: selected.id },
    });
    navigate("Rooms");
    fireEvent.click(await screen.findByRole("button", { name: "Add" }));
    dialog = within(screen.getByRole("dialog"));
    fireEvent.change(dialog.getByRole("combobox", { name: "Properties" }), {
      target: { value: selected.id },
    });
    fill("Room number", "UI202", dialog);
    fill("Monthly rent", "1000000", dialog);
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));
    await modalSaved();
    navigate("Dashboard");
    fireEvent.click(await screen.findByRole("link", { name: "Add tenant" }));
    dialog = within(await screen.findByRole("dialog"));
    const room = await success(
      sb.from("rooms").select("id").eq("property_id", selected.id).single(),
    );
    fireEvent.change(dialog.getByLabelText("Rooms", {}), {
      target: { value: room.id },
    });
    fill("Full name", "UI Tenant", dialog);
    fireEvent.click(dialog.getByRole("button", { name: "Save" }));
    await modalSaved();
    navigate("Billing");
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Generate invoice",
      }),
    );
    dialog = within(screen.getByRole("dialog"));
    await dialog.findByLabelText("Water current");
    fill("Water current", "10", dialog);
    fill("Electricity current", "10", dialog);
    fireEvent.click(dialog.getByRole("button", { name: "Generate invoice" }));
    await modalSaved();
    fireEvent.click(
      await screen.findByRole("button", {
        name: "Record payment",
      }),
    );
    dialog = within(screen.getByRole("dialog"));
    fill("Amount", "500000", dialog);
    fireEvent.click(dialog.getByRole("button", { name: "Record payment" }));
    await modalSaved();
    await screen.findByText("Partial");
    await screen.findByText("565,000");
    navigate("Dashboard");
    await screen.findByRole("link", { name: "Add tenant" });
    const dashboard = document.querySelector(
      ".approved-dashboard",
    ) as HTMLElement;
    expect(
      within(dashboard)
        .getByText("Recorded payments this month")
        .closest(".kpi"),
    ).toHaveTextContent("500,000");
    expect(
      within(dashboard).getByText("Outstanding").closest(".kpi"),
    ).toHaveTextContent("565,000");
    navigate("Payments");
    fireEvent.click(await screen.findByRole("button", { name: "Receipt" }));
    expect(screen.getByRole("dialog")).toHaveTextContent("ໃບຮັບເງິນ");
    expect(screen.getByRole("dialog")).toHaveTextContent("500,000");
    expect(screen.getByRole("dialog")).toHaveTextContent("UI202");
    fireEvent.click(
      within(screen.getByRole("dialog")).getByRole("button", { name: /Close/ }),
    );
    const tenant = await success(
      sb.from("tenants").select("id,org_id").eq("room_id", room.id).single(),
    );
    const invited = await signup("ui-tenant");
    const token = await success(
      sb.rpc(
        "create_invitation" as never,
        {
          p_org: tenant.org_id,
          p_email: invited.email,
          p_role: "tenant",
          p_tenant: tenant.id,
        } as never,
      ),
    );
    await success(invited.c.rpc("accept_invitation", { p_token: token }));
    await sb.auth.signOut();
    await screen.findByRole("button", { name: "Sign in" });
    fill("Email", invited.email);
    fill("Password", password);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole(
      "heading",
      { name: "Tenant portal" },
      { timeout: 15000 },
    );
    expect(
      screen.queryByRole("button", { name: "Generate invoice" }),
    ).not.toBeInTheDocument();
    await waitFor(() =>
      expect(screen.getByRole("main")).toHaveTextContent("UI202"),
    );
  }, 60000);
  it("allows a platform admin without an organization to inspect and approve subscription slips", async () => {
    await i18n.changeLanguage("en");
    await sb.auth.signOut();
    const owner = await signup("ui-review-owner");
    const org = await rpc<string>(owner.c, "complete_onboarding", {
      p_details: {
        full_name: "Review owner",
        phone: "02055555555",
        property_name: "Admin Review " + marker,
        country: "Laos",
        province: "Test",
        district: "Test",
        property_type: "dormitory",
        property_status: "operating",
        planned_rooms: 1,
        terms_accepted: true,
      },
    });
    const plan = (
      await success(
        owner.c
          .from("subscriptions")
          .select("plan_id")
          .eq("org_id", org)
          .single(),
      )
    ).plan_id;
    const path = org + "/" + crypto.randomUUID() + ".png";
    await success(
      owner.c.storage
        .from("slips")
        .upload(path, new Uint8Array([1, 2, 3]), { contentType: "image/png" }),
    );
    await success(
      owner.c.from("payment_submissions").insert({
        org_id: org,
        plan_id: plan,
        amount_lak: 100000,
        slip_path: path,
      }),
    );
    const admin = await signup("ui-review-admin");
    await success(
      service.from("platform_admins").insert({ user_id: admin.id }),
    );
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={cache}>
        <MemoryRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole("button", { name: "Sign in" });
    fill("Email", admin.email);
    fill("Password", password);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole("heading", { name: "Administration", level: 1 });
    expect(
      screen.queryByRole("heading", { name: "Complete setup" }),
    ).not.toBeInTheDocument();
    const title = await screen.findByRole("heading", {
      name: "Admin Review " + marker,
    });
    const row = within(title.closest(".admin-submission") as HTMLElement);
    fireEvent.click(row.getByRole("button", { name: "View slip" }));
    const link = await row.findByRole("link", { name: "View slip" });
    expect((await fetch(link.getAttribute("href")!)).ok).toBe(true);
    fireEvent.click(row.getByRole("button", { name: "Approve" }));
    await waitFor(() =>
      expect(
        screen.queryByRole("heading", { name: "Admin Review " + marker }),
      ).not.toBeInTheDocument(),
    );
    expect(
      (
        await success(
          owner.c
            .from("subscriptions")
            .select("status")
            .eq("org_id", org)
            .single(),
        )
      ).status,
    ).toBe("active");
  });
  it("submits a correctly priced subscription slip only after recipient confirmation and renews for 30 days after review", async () => {
    await i18n.changeLanguage("en");
    const owner = await signup("ui-subscription-owner");
    const org = await rpc<string>(owner.c, "complete_onboarding", {
      p_details: {
        full_name: "Subscription QA",
        phone: "02055555555",
        property_name: "Subscription QA " + marker,
        country: "Laos",
        province: "Test",
        district: "Test",
        property_type: "dormitory",
        property_status: "operating",
        planned_rooms: 1,
        terms_accepted: true,
      },
    });
    const cache = new QueryClient({
      defaultOptions: { queries: { retry: false } },
    });
    render(
      <QueryClientProvider client={cache}>
        <MemoryRouter>
          <AuthProvider>
            <App />
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>,
    );
    await screen.findByRole("button", { name: "Sign in" });
    fill("Email", owner.email);
    fill("Password", password);
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await screen.findByRole(
      "heading",
      { name: "Dashboard", level: 1 },
      { timeout: 15000 },
    );
    await waitFor(() =>
      expect(
        within(
          document.querySelector(".primary-navigation") as HTMLElement,
        ).getByRole("link", { name: "Dashboard" }),
      ).toHaveAttribute("aria-current", "page"),
    );
    navigate("Subscription");
    const input = await screen.findByLabelText("Payment slip");
    expect(screen.getByText("LOCAL QA ONLY — no real transfers")).toBeVisible();
    const planId = (screen.getByLabelText("Choose plan") as HTMLSelectElement)
      .value;
    const plan = await success(
      owner.c.from("plans").select("price_lak").eq("id", planId).single(),
    );
    const bytes = Uint8Array.from(
      atob(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+jK5kAAAAASUVORK5CYII=",
      ),
      (char) => char.charCodeAt(0),
    );
    fireEvent.change(input, {
      target: {
        files: [new File([bytes], "local-slip.png", { type: "image/png" })],
      },
    });
    const submit = screen.getByRole("button", { name: "Submit slip" });
    expect(submit).toBeDisabled();
    fireEvent.click(
      screen.getByRole("checkbox", {
        name: "I checked the recipient and selected amount, and read the service and refund terms.",
      }),
    );
    expect(submit).toBeEnabled();
    fireEvent.click(submit);
    await screen.findByText("pending", { exact: true }, { timeout: 15000 });
    const submission = await success(
      owner.c
        .from("payment_submissions")
        .select("*")
        .eq("org_id", org)
        .single(),
    );
    expect(submission.amount_lak).toBe(plan.price_lak);
    expect(submission.plan_id).toBe(planId);
    const reviewer = await signup("ui-subscription-reviewer");
    await success(
      service.from("platform_admins").insert({ user_id: reviewer.id }),
    );
    const approvedAt = Date.now();
    await rpc(reviewer.c, "approve_payment", { p_submission: submission.id });
    const subscription = await success(
      owner.c
        .from("subscriptions")
        .select("status,current_period_end")
        .eq("org_id", org)
        .single(),
    );
    expect(subscription.status).toBe("active");
    expect(
      Math.abs(
        Date.parse(subscription.current_period_end!) - approvedAt - 30 * 864e5,
      ),
    ).toBeLessThan(10000);
  }, 60000);
});
