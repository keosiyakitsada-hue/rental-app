import { useTranslation } from "react-i18next";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  CartesianGrid,
  Legend,
} from "recharts";
import { useWorkspace, useInvoices } from "../lib/workspace";
import { usePayments, invoiceBalance } from "../lib/finance";
import { useOperationRows } from "./operations";
import { money } from "../lib/utils";
import { Panel, Loading, ErrorBox, Notice } from "../components/common";
export function ReportsPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const invoices = useInvoices(),
    payments = usePayments(),
    expenses = useOperationRows("expenses");
  if (!w.upgraded)
    return (
      <Notice>
        {t(
          "Backend update required for this feature. Existing records remain available.",
        )}
      </Notice>
    );
  if (invoices.isPending || payments.isPending || expenses.isPending)
    return <Loading />;
  if (invoices.error || payments.error || expenses.error)
    return (
      <ErrorBox error={invoices.error || payments.error || expenses.error} />
    );
  const exp = (expenses.data || []).filter(
    (x) =>
      !w.propertyId || ("property_id" in x && x.property_id === w.propertyId),
  );
  const income = (payments.data || []).reduce((s, p) => s + p.amount_lak, 0);
  const spent = exp.reduce(
    (s, e) => s + ("amount_lak" in e ? e.amount_lak : 0),
    0,
  );
  const outstanding = (invoices.data || []).reduce(
    (s, i) => s + invoiceBalance(i, payments.data),
    0,
  );
  const months = new Map<
    string,
    { month: string; income: number; expenses: number }
  >();
  for (const p of payments.data || []) {
    const m = new Intl.DateTimeFormat("en-CA", {
      timeZone: "Asia/Vientiane",
      year: "numeric",
      month: "2-digit",
    })
      .format(new Date(p.received_at))
      .slice(0, 7);
    const row = months.get(m) || { month: m, income: 0, expenses: 0 };
    row.income += p.amount_lak;
    months.set(m, row);
  }
  for (const e of exp) {
    if (!("spent_on" in e)) continue;
    const m = e.spent_on.slice(0, 7);
    const row = months.get(m) || { month: m, income: 0, expenses: 0 };
    row.expenses += e.amount_lak;
    months.set(m, row);
  }
  return (
    <>
      <div className="kpi-grid">
        {[
          ["Recorded payments", income],
          ["Expenses", spent],
          ["Net", income - spent],
          ["Outstanding", outstanding],
        ].map(([name, value], i) => (
          <div
            key={name}
            className={"kpi " + ["green", "amber", "blue", "purple"][i]}
          >
            <span>{t(String(name))}</span>
            <strong>
              {money(Number(value))}
              <small> {t("LAK")}</small>
            </strong>
          </div>
        ))}
      </div>
      <Panel title={t("Reports")}>
        <div
          className="report-chart"
          role="img"
          aria-label={t("Income") + " / " + t("Expenses")}
        >
          <ResponsiveContainer width="100%" height={320}>
            <BarChart
              data={[...months.values()].sort((a, b) =>
                a.month.localeCompare(b.month),
              )}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#26344b" />
              <XAxis dataKey="month" stroke="#9aaac1" />
              <YAxis stroke="#9aaac1" />
              <Tooltip
                contentStyle={{
                  background: "#101e32",
                  border: "1px solid #30415b",
                }}
              />
              <Legend />
              <Bar
                dataKey="income"
                name={t("Income")}
                fill="#34d399"
                radius={[4, 4, 0, 0]}
              />
              <Bar
                dataKey="expenses"
                name={t("Expenses")}
                fill="#fbbf24"
                radius={[4, 4, 0, 0]}
              />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                <th>{t("Month")}</th>
                <th>{t("Income")}</th>
                <th>{t("Expenses")}</th>
                <th>{t("Net")}</th>
              </tr>
            </thead>
            <tbody>
              {[...months.values()]
                .sort((a, b) => a.month.localeCompare(b.month))
                .map((r) => (
                  <tr key={r.month}>
                    <td>{r.month}</td>
                    <td>{money(r.income)}</td>
                    <td>{money(r.expenses)}</td>
                    <td>{money(r.income - r.expenses)}</td>
                  </tr>
                ))}
            </tbody>
          </table>
        </div>
      </Panel>
      <Notice>
        {t("Legacy paid invoices are separate from recorded payment receipts.")}
      </Notice>
    </>
  );
}
