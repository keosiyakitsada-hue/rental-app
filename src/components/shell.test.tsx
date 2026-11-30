import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import "../lib/i18n";
import i18n from "../lib/i18n";
const state = vi.hoisted(() => ({ role: "owner" }));
vi.mock("../lib/auth", () => ({
  useAuth: () => ({
    session: {
      user: { id: "u", email: "owner@test.local", user_metadata: {} },
    },
  }),
}));
vi.mock("../lib/workspace", () => ({
  useWorkspace: () => ({
    role: state.role,
    orgId: "o",
    orgName: "Test organization",
    propertyId: "",
    properties: [],
    members: [],
    subscription: { status: "active", current_period_end: null },
    isAdmin: false,
  }),
  canAccess: (path: string, role: string) =>
    role === "owner" || ["dashboard", "rooms", "properties"].includes(path),
}));
vi.mock("../lib/supabase", () => ({ sb: { auth: { signOut: vi.fn() } } }));
import { Shell } from "./shell";
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});
beforeEach(async () => {
  state.role = "owner";
  await i18n.changeLanguage("en");
  vi.stubGlobal("matchMedia", () => ({
    matches: true,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  }));
});
describe("mobile navigation accessibility", () => {
  it("makes a closed drawer inert and closes it with Escape while restoring body scrolling", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Shell />
      </MemoryRouter>,
    );
    const sidebar = document.querySelector(".workspace-navigation")!;
    expect(sidebar).toHaveAttribute("inert");
    expect(sidebar).toHaveAttribute("aria-hidden", "true");
    fireEvent.click(screen.getAllByRole("button", { name: "More" })[0]);
    expect(sidebar).not.toHaveAttribute("inert");
    expect(sidebar).toHaveAttribute("aria-modal", "true");
    expect(document.body.style.overflow).toBe("hidden");
    fireEvent.keyDown(document, { key: "Escape" });
    expect(sidebar).toHaveAttribute("inert");
    expect(document.body.style.overflow).toBe("");
  });
  it("does not include financial navigation for staff even in the closed drawer", () => {
    state.role = "staff";
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Shell />
      </MemoryRouter>,
    );
    expect(
      screen.queryByRole("link", { name: "Billing", hidden: true }),
    ).not.toBeInTheDocument();
    expect(
      screen.queryByRole("link", { name: "Staff", hidden: true }),
    ).not.toBeInTheDocument();
  });
});

describe("top navigation routing", () => {
  it("exposes all seven primary destinations on mobile without opening More", () => {
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Shell />
      </MemoryRouter>,
    );
    for (const name of [
      "Dashboard",
      "Properties",
      "Rooms",
      "Tenants",
      "Billing",
      "Payments",
      "Reports",
    ]) {
      const link = screen.getByRole("link", { name });
      expect(link.closest(".primary-links")).not.toBeNull();
      expect(link.closest("[hidden],[inert]")).toBeNull();
    }
  });

  it("preserves the layout class and exposes the active route", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Shell />
      </MemoryRouter>,
    );
    const dashboard = screen
      .getAllByRole("link", { name: "Dashboard" })
      .find((link) => link.closest(".side-nav"))!;
    expect(dashboard).toHaveClass("nav-item");
    expect(dashboard).toHaveAttribute("aria-current", "page");
    const rooms = screen
      .getAllByRole("link", { name: "Rooms" })
      .find((link) => link.closest(".side-nav"))!;
    expect(rooms).toHaveClass("nav-item");
    expect(rooms).not.toHaveAttribute("aria-current");
  });
});

describe("desktop dropdown interaction", () => {
  it("opens permitted navigation and dismisses with Escape or an outside pointer", () => {
    vi.stubGlobal("matchMedia", () => ({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }));
    render(
      <MemoryRouter initialEntries={["/dashboard"]}>
        <Shell />
      </MemoryRouter>,
    );
    const trigger = screen.getByRole("button", { name: "More" });
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    expect(
      screen.queryByRole("link", { name: "Contracts" }),
    ).not.toBeInTheDocument();
    fireEvent.click(trigger);
    expect(screen.getByRole("link", { name: "Contracts" })).toBeVisible();
    fireEvent.keyDown(document, { key: "Escape" });
    expect(trigger).toHaveFocus();
    expect(trigger).toHaveAttribute("aria-expanded", "false");
    fireEvent.click(trigger);
    fireEvent.pointerDown(document.body);
    expect(trigger).toHaveAttribute("aria-expanded", "false");
  });
});
