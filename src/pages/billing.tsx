import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Printer, Plus, CreditCard } from "lucide-react";
import { useWorkspace, useTenants, useInvoices } from "../lib/workspace";
import { usePayments, invoiceBalance } from "../lib/finance";
import { rpc, sb, result } from "../lib/supabase";
import { money, monthStart } from "../lib/utils";
import type { OperationRows } from "../lib/schema";
import { Panel, ErrorBox, Empty, Loading, Notice } from "../components/common";
import { DataForm } from "../components/data-form";
import { Dialog } from "../components/ui/dialog";
import { Button } from "../components/ui/button";
import type { InvoiceRow } from "./core";
export function BillingPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const invoices = useInvoices(),
    payments = usePayments();
  const [generating, setGenerating] = useState(false),
    [paying, setPaying] = useState<InvoiceRow | null>(null),
    [printing, setPrinting] = useState<InvoiceRow | null>(null);
  if (invoices.isPending || (w.upgraded && payments.isPending))
    return <Loading />;
  if (invoices.error || payments.error)
    return <ErrorBox error={invoices.error || payments.error} />;
  return (
    <>
      {!w.upgraded && (
        <Notice>
          {t(
            "Backend update required for this feature. Existing records remain available.",
          )}
        </Notice>
      )}
      <Panel
        title={t("Recent invoices")}
        action={
          w.canWrite &&
          w.upgraded && (
            <Button onClick={() => setGenerating(true)}>
              <Plus size={16} />
              {t("Generate invoice")}
            </Button>
          )
        }
      >
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Room number",
                  "Tenants",
                  "Month",
                  "Total",
                  "Balance",
                  "Status",
                  "",
                ].map((x) => (
                  <th key={x}>{x ? t(x) : ""}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {invoices.data?.map((i) => {
                const balance = invoiceBalance(i, payments.data);
                return (
                  <tr key={i.id}>
                    <td>
                      <b>{i.rooms.room_no}</b>
                    </td>
                    <td>{i.tenants?.name || "—"}</td>
                    <td>{i.month.slice(0, 7)}</td>
                    <td>{money(i.total_lak)}</td>
                    <td>{money(balance)}</td>
                    <td>
                      <span
                        className={
                          "badge " + (balance === 0 ? "occupied" : "vacant")
                        }
                      >
                        {t(
                          balance === 0
                            ? "paid"
                            : balance < i.total_lak
                              ? "partial"
                              : "unpaid",
                        )}
                      </span>
                    </td>
                    <td>
                      <div className="row-actions">
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label={t("Print")}
                          onClick={() => setPrinting(i)}
                        >
                          <Printer size={17} />
                        </Button>
                        {w.canWrite && w.upgraded && balance > 0 && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => setPaying(i)}
                          >
                            <CreditCard size={15} />
                            {t("Record payment")}
                          </Button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
        {!invoices.data?.length && <Empty />}
      </Panel>
      <Dialog
        open={generating}
        onOpenChange={setGenerating}
        title={t("Generate invoice")}
      >
        {generating && (
          <GenerateInvoice
            onDone={() => {
              setGenerating(false);
              w.refresh();
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={!!paying}
        onOpenChange={() => setPaying(null)}
        title={t("Record payment")}
      >
        {paying && (
          <PaymentForm
            key={paying.id}
            invoice={paying}
            balance={invoiceBalance(paying, payments.data)}
            onDone={() => {
              setPaying(null);
              w.refresh();
            }}
          />
        )}
      </Dialog>
      <Dialog
        open={!!printing}
        onOpenChange={() => setPrinting(null)}
        title={t("Invoice")}
      >
        {printing && (
          <DocumentView
            organization={w.orgName}
            invoice={printing}
            payments={payments.data || []}
          />
        )}
      </Dialog>
    </>
  );
}
function GenerateInvoice({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const w = useWorkspace();
  const tenants = useTenants();
  const [tenantId, setTenantId] = useState(""),
    [month, setMonth] = useState(monthStart().slice(0, 7));
  const active = (tenants.data || []).filter((x) => x.active);
  const tenant = active.find((x) => x.id === tenantId) || active[0];
  const previous = useQuery({
    queryKey: ["meter", w.userId, w.orgId, tenant?.room_id, month],
    queryFn: () =>
      result(
        sb
          .from("meter_readings")
          .select("water_curr,elec_curr")
          .eq("org_id", w.orgId)
          .eq("room_id", tenant!.room_id)
          .lt("month", month + "-01")
          .order("month", { ascending: false })
          .limit(1),
      ),
    enabled: !!tenant && /^\d{4}-\d{2}$/.test(month),
  });
  if (tenants.isPending) return <Loading />;
  if (tenants.error) return <ErrorBox error={tenants.error} />;
  if (!tenant) return <Empty />;
  return (
    <>
      <label className="field">
        <span>{t("Tenants")}</span>
        <select value={tenant.id} onChange={(e) => setTenantId(e.target.value)}>
          {active.map((x) => (
            <option value={x.id} key={x.id}>
              {x.rooms.room_no} · {x.name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span>{t("Month")}</span>
        <input
          type="month"
          required
          value={month}
          onChange={(e) => setMonth(e.target.value)}
        />
      </label>
      {previous.isPending ? (
        <Loading />
      ) : previous.error ? (
        <ErrorBox error={previous.error} />
      ) : (
        <DataForm
          key={tenant.id + month + JSON.stringify(previous.data)}
          fields={[
            {
              name: "water_prev",
              label: "Water previous",
              type: "number",
              defaultValue: String(previous.data?.[0]?.water_curr || 0),
            },
            { name: "water_curr", label: "Water current", type: "number" },
            {
              name: "elec_prev",
              label: "Electricity previous",
              type: "number",
              defaultValue: String(previous.data?.[0]?.elec_curr || 0),
            },
            { name: "elec_curr", label: "Electricity current", type: "number" },
          ]}
          submitLabel="Generate invoice"
          onSubmit={async (v) => {
            await rpc("generate_invoice", {
              p_org: w.orgId,
              p_room: tenant.room_id,
              p_tenant: tenant.id,
              p_month: month + "-01",
              p_water_prev: Number(v.water_prev),
              p_water_curr: Number(v.water_curr),
              p_elec_prev: Number(v.elec_prev),
              p_elec_curr: Number(v.elec_curr),
            });
            onDone();
          }}
        />
      )}
    </>
  );
}
function PaymentForm({
  invoice,
  balance,
  onDone,
}: {
  invoice: InvoiceRow;
  balance: number;
  onDone: () => void;
}) {
  const { t } = useTranslation();
  const w = useWorkspace();
  const [requestId] = useState(() => crypto.randomUUID());
  return (
    <>
      <p>
        {invoice.rooms.room_no} · {invoice.tenants?.name} · {t("Balance")}:{" "}
        <b>
          {money(balance)} {t("LAK")}
        </b>
      </p>
      <DataForm
        fields={[
          {
            name: "amount",
            label: "Amount",
            type: "number",
            min: 1,
            defaultValue: String(balance),
          },
          {
            name: "method",
            label: "Method",
            type: "select",
            options: ["cash", "transfer"].map((x) => ({ value: x, label: x })),
            defaultValue: "cash",
          },
          { name: "reference", label: "Reference", required: false },
        ]}
        submitLabel="Record payment"
        onSubmit={async (v) => {
          await rpc("record_payment", {
            p_org: w.orgId,
            p_invoice: invoice.id,
            p_amount: Number(v.amount),
            p_method: v.method,
            p_reference: v.reference,
            p_request: requestId,
          });
          onDone();
        }}
      />
    </>
  );
}
const both = (lo: string, en: string) => (
  <span className="bilingual">
    {lo}
    <small>{en}</small>
  </span>
);
export function DocumentView({
  invoice,
  payments,
  receipt,
  organization,
}: {
  organization: string;
  invoice: InvoiceRow;
  payments: OperationRows["payments"][];
  receipt?: OperationRows["payments"];
}) {
  const { t } = useTranslation();
  return (
    <>
      <div className="print-document">
        <div className="document-head">
          <div>
            <h1>HOMORA</h1>
            <p>{organization}</p>
          </div>
          <h2>
            {receipt ? both("ໃບຮັບເງິນ", "Receipt") : both("ໃບແຈ້ງໜີ້", "Invoice")}
          </h2>
        </div>
        <dl className="review">
          <div>
            <dt>{both("ເລກອ້າງອີງ", "Reference")}</dt>
            <dd className="mono">{receipt?.id || invoice.id}</dd>
          </div>
          <div>
            <dt>{both("ເລກຫ້ອງ", "Room")}</dt>
            <dd>{invoice.rooms.room_no}</dd>
          </div>
          <div>
            <dt>{both("ຜູ້ເຊົ່າ", "Tenant")}</dt>
            <dd>{invoice.tenants?.name || "—"}</dd>
          </div>
          <div>
            <dt>{both("ເດືອນ", "Month")}</dt>
            <dd>{invoice.month.slice(0, 7)}</dd>
          </div>
        </dl>
        {receipt ? (
          <dl className="review">
            <div>
              <dt>{both("ວັນທີ", "Date")}</dt>
              <dd>{new Date(receipt.received_at).toLocaleString()}</dd>
            </div>
            <div>
              <dt>{both("ວິທີຊຳລະ", "Method")}</dt>
              <dd>{t(receipt.method)}</dd>
            </div>
            <div>
              <dt>{both("ຮັບເງິນ", "Amount received")}</dt>
              <dd>
                <b>{money(receipt.amount_lak)} LAK / ກີບ</b>
              </dd>
            </div>
          </dl>
        ) : (
          <table>
            <tbody>
              {[
                [both("ຄ່າເຊົ່າ", "Rent"), invoice.rent_lak],
                [both("ຄ່ານ້ຳ", "Water"), invoice.water_lak],
                [both("ຄ່າໄຟ", "Electricity"), invoice.elec_lak],
                [both("ລວມ", "Total"), invoice.total_lak],
                [
                  both("ຍອດຄ້າງຊຳລະ", "Balance"),
                  invoiceBalance(invoice, payments),
                ],
              ].map(([label, value], i) => (
                <tr key={i}>
                  <td>{label}</td>
                  <td className="align-right">
                    <b>{money(value as number)} LAK / ກີບ</b>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      <Button className="no-print" onClick={() => window.print()}>
        <Printer size={16} />
        {t("Print")}
      </Button>
    </>
  );
}
export function PaymentsPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const payments = usePayments(),
    invoices = useInvoices();
  const [receipt, setReceipt] = useState<OperationRows["payments"] | null>(
    null,
  );
  if (!w.upgraded)
    return (
      <Notice>
        {t(
          "Backend update required for this feature. Existing records remain available.",
        )}
      </Notice>
    );
  if (payments.isPending || invoices.isPending) return <Loading />;
  if (payments.error || invoices.error)
    return <ErrorBox error={payments.error || invoices.error} />;
  const invoice = invoices.data?.find((i) => i.id === receipt?.invoice_id);
  return (
    <>
      <Panel title={t("Payment history")}>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {["Date", "Reference", "Amount", "Method", "Receipt"].map(
                  (x) => (
                    <th key={x}>{t(x)}</th>
                  ),
                )}
              </tr>
            </thead>
            <tbody>
              {payments.data?.map((p) => (
                <tr key={p.id}>
                  <td>{new Date(p.received_at).toLocaleDateString()}</td>
                  <td>{p.reference || p.id.slice(0, 8)}</td>
                  <td>
                    {money(p.amount_lak)} {t("LAK")}
                  </td>
                  <td>{t(p.method)}</td>
                  <td>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setReceipt(p)}
                    >
                      {t("Receipt")}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!payments.data?.length && <Empty />}
      </Panel>
      <Notice>
        {t("Legacy paid invoices are separate from recorded payment receipts.")}
      </Notice>
      <Dialog
        open={!!receipt}
        onOpenChange={() => setReceipt(null)}
        title={t("Receipt")}
      >
        {receipt && invoice && (
          <DocumentView
            organization={w.orgName}
            receipt={receipt}
            invoice={invoice}
            payments={payments.data || []}
          />
        )}
      </Dialog>
    </>
  );
}
