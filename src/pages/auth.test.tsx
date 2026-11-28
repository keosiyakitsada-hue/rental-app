import { afterEach, beforeEach, describe, it, expect, vi } from "vitest";
import {
  render,
  screen,
  fireEvent,
  waitFor,
  cleanup,
} from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { RegistrationPage, AuthPage } from "./auth";
import i18n from "../lib/i18n";
const auth = vi.hoisted(() => ({
  signUp: vi.fn(),
  signInWithPassword: vi.fn(),
  resetPasswordForEmail: vi.fn(),
  updateUser: vi.fn(),
}));
vi.mock("../lib/supabase", () => ({ sb: { auth }, rpc: vi.fn() }));
vi.mock("../lib/auth", () => ({
  useAuth: () => ({ session: null, finishRecovery: vi.fn() }),
}));
afterEach(cleanup);
beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("en");
});
function fill(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } });
}
describe("registration and bilingual authentication", () => {
  it("preserves form input when switching language", async () => {
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );
    fill("Email", "owner@example.test");
    fill("Password", "typed-secret");
    fireEvent.click(screen.getByRole("button", { name: "ລາວ" }));
    await waitFor(() =>
      expect(screen.getByLabelText("ອີເມວ")).toHaveValue("owner@example.test"),
    );
    expect(screen.getByLabelText("ລະຫັດຜ່ານ")).toHaveValue("typed-secret");
    expect(document.documentElement.lang).toBe("lo");
  });
  it("does not self-register staff accounts", () => {
    render(
      <MemoryRouter>
        <RegistrationPage />
      </MemoryRouter>,
    );
    fireEvent.change(screen.getByLabelText("Role"), {
      target: { value: "staff" },
    });
    expect(screen.getByRole("button", { name: "Next" })).toBeDisabled();
    expect(
      screen.getByText(
        "Staff and tenants must use a secure invitation from the property owner.",
      ),
    ).toBeVisible();
    expect(auth.signUp).not.toHaveBeenCalled();
  });
  it("reviews all details without revealing or storing the password and submits only after consent", async () => {
    auth.signUp.mockResolvedValue({ data: { session: null }, error: null });
    render(
      <MemoryRouter>
        <RegistrationPage />
      </MemoryRouter>,
    );
    fill("Full name", "Test Owner");
    fill("Phone", "02055555555");
    fill("Email", "owner@example.test");
    fill("Password", "never-store-this");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByLabelText("Property name");
    fill("Property name", "Test Property");
    fill("Province", "Vientiane");
    fill("District", "Test District");
    fireEvent.click(screen.getByRole("button", { name: "Next" }));
    await screen.findByText("Test Property");
    expect(
      screen.queryByDisplayValue("never-store-this"),
    ).not.toBeInTheDocument();
    expect(auth.signUp).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(screen.getByText("Required")).toBeVisible());
    expect(auth.signUp).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("checkbox"));
    fireEvent.click(screen.getByRole("button", { name: "Create account" }));
    await waitFor(() => expect(auth.signUp).toHaveBeenCalledTimes(1));
    const payload = auth.signUp.mock.calls[0][0];
    expect(payload.password).toBe("never-store-this");
    expect(JSON.stringify(payload.options.data)).not.toContain(
      "never-store-this",
    );
    expect(payload.options.data.onboarding.property_name).toBe("Test Property");
    expect(payload.options.data.onboarding.terms_accepted).toBe(true);
    expect(Object.values(localStorage).join("")).not.toContain(
      "never-store-this",
    );
  });
  it("shows a rejected sign-in instead of navigating into a dashboard", async () => {
    auth.signInWithPassword.mockResolvedValue({
      error: { message: "Invalid login credentials" },
    });
    render(
      <MemoryRouter>
        <AuthPage />
      </MemoryRouter>,
    );
    fill("Email", "owner@example.test");
    fill("Password", "wrong-password");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(screen.getByRole("alert")).toHaveTextContent(
        "Invalid login credentials",
      ),
    );
  });
  it("allows an existing invited account to sign in with its legacy password", async () => {
    auth.signInWithPassword.mockResolvedValue({
      data: { session: null },
      error: null,
    });
    render(
      <MemoryRouter initialEntries={["/invite?token=test"]}>
        <AuthPage mode="invite" />
      </MemoryRouter>,
    );
    fill("Email", "invited@example.test");
    fill("Password", "sixsix");
    fireEvent.click(screen.getByRole("button", { name: "Sign in" }));
    await waitFor(() =>
      expect(auth.signInWithPassword).toHaveBeenCalledWith({
        email: "invited@example.test",
        password: "sixsix",
      }),
    );
  });
});
