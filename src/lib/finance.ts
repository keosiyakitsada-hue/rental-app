import { useQuery } from "@tanstack/react-query";
import { useWorkspace, useInvoices } from "./workspace";
import { sb, allRows } from "./supabase";
import type { OperationRows } from "./schema";
export function usePayments() {
  const w = useWorkspace();
  const invoices = useInvoices();
  const payments = useQuery({
    queryKey: ["payments", w.userId, w.orgId],
    queryFn: () =>
      allRows((from, to) =>
        sb
          .from("payments")
          .select("*")
          .eq("org_id", w.orgId)
          .order("received_at", { ascending: false })
          .order("id")
          .range(from, to),
      ),
    enabled:
      w.upgraded &&
      ["owner", "manager"].includes(w.role) &&
      (!w.propertyId || invoices.isSuccess),
  });
  // Cache organization payments, then derive the property view from the current
  // invoice set. A cached filtered result becomes stale after an invoice refetch.
  const invoiceIds = new Set(
    (invoices.data || []).map((invoice) => invoice.id),
  );
  return {
    ...payments,
    data: w.propertyId
      ? payments.data?.filter((payment) => invoiceIds.has(payment.invoice_id))
      : payments.data,
    isPending:
      payments.isPending || (Boolean(w.propertyId) && invoices.isPending),
    error: payments.error || invoices.error,
  };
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
