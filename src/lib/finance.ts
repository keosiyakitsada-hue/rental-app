import { useQuery } from "@tanstack/react-query";
import { useWorkspace, useInvoices } from "./workspace";
import { sb, allRows } from "./supabase";
import type { OperationRows } from "./schema";
export function usePayments() {
  const w = useWorkspace();
  const invoices = useInvoices();
  return useQuery({
    queryKey: ["payments", w.userId, w.orgId, w.propertyId],
    queryFn: async () => {
      const all = await allRows((from, to) =>
        sb
          .from("payments")
          .select("*")
          .eq("org_id", w.orgId)
          .order("received_at", { ascending: false })
          .order("id")
          .range(from, to),
      );
      if (!w.propertyId) return all;
      const ids = new Set((invoices.data || []).map((i) => i.id));
      return all.filter((p) => ids.has(p.invoice_id));
    },
    enabled:
      w.upgraded &&
      ["owner", "manager"].includes(w.role) &&
      (!w.propertyId || invoices.isSuccess),
  });
}
export function invoiceBalance(
  invoice: { id: string; total_lak: number; status: string },
  payments: OperationRows["payments"][] = [],
) {
  return invoice.status === "paid"
    ? 0
    : Math.max(
        0,
        invoice.total_lak -
          payments
            .filter((p) => p.invoice_id === invoice.id)
            .reduce((s, p) => s + p.amount_lak, 0),
      );
}
