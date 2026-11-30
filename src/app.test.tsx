import { afterEach, expect, it, vi } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import i18n from "./lib/i18n";
vi.mock("./lib/auth", () => ({
  useAuth: () => ({ loading: false, session: { user: { id: "local-test" } } }),
}));
vi.mock("./lib/workspace", async () => ({
  ...(await vi.importActual("./lib/workspace")),
  useMemberships: () => ({
    isPending: false,
    isSuccess: false,
    error: new Error("Membership lookup failed"),
  }),
  useCapabilities: () => ({
    isPending: false,
    isSuccess: true,
    data: { version: 1 },
  }),
}));
vi.mock("@tanstack/react-query", async () => ({
  ...(await vi.importActual("@tanstack/react-query")),
  useQuery: ({ queryKey }: { queryKey: string[] }) =>
    queryKey[0] === "admin"
      ? { isPending: false, isSuccess: true, data: false }
      : { isPending: true, isSuccess: false },
}));
import App from "./app";
afterEach(cleanup);
it("shows membership failures instead of waiting forever for a disabled tenant query", async () => {
  await i18n.changeLanguage("en");
  render(
    <MemoryRouter>
      <App />
    </MemoryRouter>,
  );
  expect(screen.getByRole("alert")).toHaveTextContent(
    "Membership lookup failed",
  );
  expect(screen.queryByRole("status")).not.toBeInTheDocument();
});
it("opens privacy information without waiting for account queries", async () => {
  await i18n.changeLanguage("en");
  render(
    <MemoryRouter initialEntries={["/privacy"]}>
      <App />
    </MemoryRouter>,
  );
  expect(
    screen.getByRole("heading", { name: "Privacy policy", level: 1 }),
  ).toBeVisible();
  expect(screen.queryByRole("alert")).not.toBeInTheDocument();
});
