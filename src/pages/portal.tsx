import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useSearchParams } from "react-router-dom";
import { useTranslation } from "react-i18next";
import { sb, result, rpc } from "../lib/supabase";
import { useAuth } from "../lib/auth";
import { money } from "../lib/utils";
import {
  Brand,
  Language,
  Panel,
  Notice,
  Loading,
  ErrorBox,
  Empty,
} from "../components/common";
import { Button } from "../components/ui/button";
import { Dialog } from "../components/ui/dialog";
import { AuthLayout } from "./auth";
import { DocumentView } from "./billing";
import type { InvoiceRow } from "./core";
import type { OperationRows } from "../lib/schema";
export function InvitationPage() {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const [error, setError] = useState<unknown>(null),
    [pending, setPending] = useState(false);
  const { session } = useAuth();
  return (
    <AuthLayout>
      <h1>{t("Invitation")}</h1>
      <p>{session?.user.email}</p>
      {error != null && <ErrorBox error={error} />}
      <Button
        disabled={pending || !params.get("token")}
        onClick={async () => {
          setPending(true);
          try {
            await rpc("accept_invitation", { p_token: params.get("token") });
            location.replace(import.meta.env.BASE_URL);
          } catch (e) {
            setError(e);
          } finally {
            setPending(false);
          }
        }}
      >
        {t("Accept invitation")}
      </Button>
      <Button variant="ghost" onClick={() => void sb.auth.signOut()}>
        {t("Sign out")}
      </Button>
    </AuthLayout>
  );
}
export function TenantPortal() {
  const { t } = useTranslation();
  const { session } = useAuth();
  const [document, setDocument] = useState<{
    invoice: InvoiceRow;
    receipt?: OperationRows["payments"];
  } | null>(null);
  const userId = session!.user.id;
  const invoices = useQuery({
    queryKey: ["portal_invoices", userId],
    queryFn: () =>
      result(
        sb
          .from("invoices")
          .select("*,rooms!inner(room_no,property_id),tenants(name,phone)")
          .order("month", { ascending: false }),
      ),
  });
  const payments = useQuery({
    queryKey: ["portal_payments", userId],
    queryFn: () =>
      result(
        sb
          .from("payments")
          .select("*")
          .order("received_at", { ascending: false }),
      ),
  });
  const contracts = useQuery({
    queryKey: ["portal_contracts", userId],
    queryFn: () =>
      result(
        sb
          .from("contracts")
          .select("*")
          .order("start_date", { ascending: false }),
      ),
  });
  const deposits = useQuery({
    queryKey: ["portal_deposits", userId],
    queryFn: () =>
      result(
        sb
          .from("deposits")
          .select("*")
          .order("created_at", { ascending: false }),
      ),
  });
  const orgs = useQuery({
    queryKey: ["portal_organizations", userId],
    queryFn: () => result(sb.from("organizations").select("id,name")),
  });
  const error =
    invoices.error ||
    payments.error ||
    contracts.error ||
    deposits.error ||
    orgs.error;
  const loading =
    invoices.isPending ||
    payments.isPending ||
    contracts.isPending ||
    deposits.isPending ||
    orgs.isPending;
  return (
    <div className="portal">
      <header className="topbar">
        <Brand />
        <Language />
        <Button variant="outline" onClick={() => void sb.auth.signOut()}>
          {t("Sign out")}
        </Button>
      </header>
      <main className="content">
        <h1>{t("Tenant portal")}</h1>
        {loading ? (
          <Loading />
        ) : error ? (
          <ErrorBox error={error} />
        ) : (
          <>
            <Panel title={t("Recent invoices")}>
              {invoices.data?.map((i) => (
                <div className="list-row" key={i.id}>
                  <div>
                    <b>
                      {t("Room number")} {i.rooms.room_no}
                    </b>
                    <small>{i.month.slice(0, 7)}</small>
                  </div>
                  <strong>
                    {money(i.total_lak)} {t("LAK")}
                  </strong>
                  <Button
                    variant="outline"
                    onClick={() => setDocument({ invoice: i })}
                  >
                    {t("Invoice")}
                  </Button>
                </div>
              ))}
              {!invoices.data?.length && <Empty />}
            </Panel>
            <Panel title={t("Payments")}>
              {payments.data?.map((p) => {
                const invoice = invoices.data?.find(
                  (i) => i.id === p.invoice_id,
                );
                return (
                  <div className="list-row" key={p.id}>
                    <span>{new Date(p.received_at).toLocaleDateString()}</span>
                    <b>
                      {money(p.amount_lak)} {t("LAK")}
                    </b>
                    {invoice && (
                      <Button
                        variant="outline"
                        onClick={() => setDocument({ invoice, receipt: p })}
                      >
                        {t("Receipt")}
                      </Button>
                    )}
                  </div>
                );
              })}
              {!payments.data?.length && <Empty />}
            </Panel>
            <Panel title={t("Contracts")}>
              {contracts.data?.map((c) => (
                <div className="list-row" key={c.id}>
                  <span>
                    {c.start_date} — {c.end_date || "—"}
                  </span>
                  <b>
                    {money(c.rent_lak)} {t("LAK")}
                  </b>
                  <span className="badge">{t(c.status)}</span>
                </div>
              ))}
              {!contracts.data?.length && <Empty />}
            </Panel>
            <Panel title={t("Deposits")}>
              {deposits.data?.map((d) => (
                <div className="list-row" key={d.id}>
                  <b>
                    {money(d.amount_lak)} {t("LAK")}
                  </b>
                  <span>{t(d.status)}</span>
                </div>
              ))}
              {!deposits.data?.length && <Empty />}
            </Panel>
            <Notice>{t("Read-only access")}</Notice>
          </>
        )}
      </main>
      <Dialog
        open={!!document}
        onOpenChange={() => setDocument(null)}
        title={t(document?.receipt ? "Receipt" : "Invoice")}
      >
        {document && (
          <DocumentView
            {...document}
            organization={
              orgs.data?.find((o) => o.id === document.invoice.org_id)?.name ||
              "HOMORA"
            }
            payments={payments.data || []}
          />
        )}
      </Dialog>
    </div>
  );
}
