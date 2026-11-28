import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { ReactNode } from "react";
const state = vi.hoisted(() => ({
  workspace: {
    orgId: "org-a",
    userId: "user-a",
    propertyId: "property-a",
    role: "owner",
    upgraded: true,
  },
  invoices: { data: [{ id: "invoice-a" }], isSuccess: true },
  allRows: vi.fn(),
}));
vi.mock("./workspace", () => ({
  useWorkspace: () => state.workspace,
  useInvoices: () => state.invoices,
}));
vi.mock("./supabase", () => ({ sb: {}, allRows: state.allRows }));
import { usePayments } from "./finance";
afterEach(cleanup);
beforeEach(() => {
  state.workspace = {
    orgId: "org-a",
    userId: "user-a",
    propertyId: "property-a",
    role: "owner",
    upgraded: true,
  };
  state.invoices = { data: [{ id: "invoice-a" }], isSuccess: true };
  state.allRows.mockReset();
});
function ReadPayments() {
  const q = usePayments();
  return <div>{q.data?.map((p) => p.id).join(",") || q.status}</div>;
}
function Provider({ children }: { children: ReactNode }) {
  return (
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      {children}
    </QueryClientProvider>
  );
}
describe("payment queries across property and invoice changes", () => {
  it("does not fetch or cache an empty filtered result before invoices are ready", async () => {
    state.invoices.isSuccess = false;
    render(
      <Provider>
        <ReadPayments />
      </Provider>,
    );
    expect(state.allRows).not.toHaveBeenCalled();
  });
  it("refilters payments when the invoice set changes in the same property", async () => {
    state.allRows.mockResolvedValue([
      { id: "payment-a", invoice_id: "invoice-a" },
      { id: "payment-b", invoice_id: "invoice-b" },
    ]);
    const client = new QueryClient({
      defaultOptions: { queries: { retry: false, staleTime: 60000 } },
    });
    const tree = () => (
      <QueryClientProvider client={client}>
        <ReadPayments />
      </QueryClientProvider>
    );
    const view = render(tree());
    await screen.findByText("payment-a");
    state.invoices = {
      data: [{ id: "invoice-a" }, { id: "invoice-b" }],
      isSuccess: true,
    };
    view.rerender(tree());
    await waitFor(() =>
      expect(screen.getByText("payment-a,payment-b")).toBeInTheDocument(),
    );
  });
});
