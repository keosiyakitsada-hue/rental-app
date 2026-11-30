import { useId, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { useTranslation } from "react-i18next";
import {
  ArrowRight,
  Building2,
  DoorOpen,
  Users,
  Wallet,
  Receipt,
  Plus,
  FileSignature,
  Wrench,
} from "lucide-react";
import { useWorkspace, useRooms, useInvoices } from "../lib/workspace";
import { usePayments, invoiceBalance } from "../lib/finance";
import { receiptSeries, vacantRooms } from "../lib/dashboard";
import { money, today } from "../lib/utils";
import type { OperationRows } from "../lib/schema";
import { useOperationRows } from "./operations";
import { Panel, Loading, Empty, ErrorBox, Notice } from "../components/common";
import { Button } from "../components/ui/button";

function ReceiptChart({
  series,
}: {
  series: ReturnType<typeof receiptSeries>;
}) {
  const { t, i18n } = useTranslation();
  const gradient = useId();
  const max = Math.max(...series.map((point) => point.amount), 1);
  const points = series.map(
    (point, index) => `${30 + index * 132},${210 - (point.amount / max) * 170}`,
  );
  const months = series.map((point) =>
    new Intl.DateTimeFormat(i18n.language === "lo" ? "lo-LA" : "en", {
      month: "short",
      timeZone: "UTC",
    }).format(new Date(point.month + "-01T00:00:00Z")),
  );
  return (
    <div className="receipt-chart">
      <svg
        viewBox="0 0 720 250"
        role="img"
        aria-label={t("Recorded payments over six months")}
      >
        <defs>
          <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
            <stop stopColor="#a576ff" stopOpacity=".3" />
            <stop offset="1" stopColor="#a576ff" stopOpacity="0" />
          </linearGradient>
        </defs>
        {[40, 96, 153, 210].map((y) => (
          <line
            key={y}
            x1="30"
            x2="690"
            y1={y}
            y2={y}
            stroke="#ffffff12"
            strokeDasharray="4 5"
          />
        ))}
        <path
          d={`M30,210 L${points.join(" L")} L690,210 Z`}
          fill={`url(#${gradient})`}
        />
        <polyline
          points={points.join(" ")}
          fill="none"
          stroke="#b18aff"
          strokeWidth="3"
          strokeLinejoin="round"
        />
        {series.map((point, index) => (
          <g key={point.month}>
            <circle
              cx={30 + index * 132}
              cy={210 - (point.amount / max) * 170}
              r="4"
              fill="#c4a5ff"
            />
            <text
              x={30 + index * 132}
              y="240"
              textAnchor="middle"
              fill="#aaa4b8"
              fontSize="13"
            >
              {months[index]}
            </text>
          </g>
        ))}
      </svg>
      <details className="chart-values">
        <summary>{t("View monthly amounts")}</summary>
        <dl>
          {series.map((point) => (
            <div key={point.month}>
              <dt>{point.month}</dt>
              <dd>
                {money(point.amount)} {t("LAK")}
              </dd>
            </div>
          ))}
        </dl>
      </details>
      <p className="dashboard-caption">
        {t(
          series.some((point) => point.amount > 0)
            ? "Recorded payments only, including partial payments. Laos time."
            : "No recorded payments in this period.",
        )}
      </p>
    </div>
  );
}

function DashboardTasks({
  unpaid,
  roomIds,
}: {
  unpaid: number;
  roomIds: Set<string>;
}) {
  const { t } = useTranslation();
  const w = useWorkspace();
  const contracts = useOperationRows("contracts"),
    maintenance = useOperationRows("maintenance");
  if (!w.upgraded)
    return (
      <Notice>
        {t(
          "Backend update required for this feature. Existing records remain available.",
        )}
      </Notice>
    );
  if (contracts.isPending || maintenance.isPending) return <Loading />;
  if (contracts.error || maintenance.error)
    return <ErrorBox error={contracts.error || maintenance.error} />;
  const end = new Date(today() + "T00:00:00Z");
  end.setUTCDate(end.getUTCDate() + 30);
  const expiring = (contracts.data as OperationRows["contracts"][]).filter(
    (row) =>
      row.status === "active" &&
      row.end_date &&
      row.end_date >= today() &&
      row.end_date <= end.toISOString().slice(0, 10) &&
      (!w.propertyId || roomIds.has(row.room_id)),
  ).length;
  const repairs = (maintenance.data as OperationRows["maintenance"][]).filter(
    (row) =>
      ["open", "in_progress"].includes(row.status) &&
      (!w.propertyId || row.property_id === w.propertyId),
  ).length;
  const items = [
    {
      name: "Unpaid invoices",
      count: unpaid,
      path: "billing",
      icon: Receipt,
      tone: "amber",
    },
    {
      name: "Contracts ending within 30 days",
      count: expiring,
      path: "contracts",
      icon: FileSignature,
      tone: "purple",
    },
    {
      name: "Open maintenance",
      count: repairs,
      path: "maintenance",
      icon: Wrench,
      tone: "blue",
    },
  ];
  return (
    <div className="dashboard-tasks">
      {items.map((item) => (
        <Link key={item.path} to={"/" + item.path}>
          <span className={"task-icon " + item.tone}>
            <item.icon size={19} />
          </span>
          <span>{t(item.name)}</span>
          <b>{item.count}</b>
          <ArrowRight size={16} />
        </Link>
      ))}
    </div>
  );
}

export function DashboardPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const [month, setMonth] = useState(() => today().slice(0, 7));
  const rooms = useRooms(),
    invoices = useInvoices(),
    payments = usePayments();
  const finance = ["owner", "manager"].includes(w.role);
  if (
    rooms.isPending ||
    (finance && (invoices.isPending || (w.upgraded && payments.isPending)))
  )
    return <Loading />;
  if (rooms.error || (finance && (invoices.error || payments.error)))
    return <ErrorBox error={rooms.error || invoices.error || payments.error} />;
  const list = rooms.data || [],
    inv = invoices.data || [];
  const occupied = list.filter((room) => room.status === "occupied").length;
  const vacant = vacantRooms(list);
  const other = list.length - occupied - vacant;
  const occupancy = list.length
    ? Math.round((occupied / list.length) * 100)
    : 0;
  const series = receiptSeries(payments.data || [], month);
  const kpis = [
    {
      name: "Total rooms",
      value: String(list.length),
      unit: "Rooms",
      icon: Building2,
      color: "purple",
    },
    {
      name: "Occupied",
      value: String(occupied),
      unit: "Rooms",
      icon: Users,
      color: "green",
    },
    {
      name: "Vacant",
      value: String(vacant),
      unit: "Rooms",
      icon: DoorOpen,
      color: "blue",
    },
    ...(finance
      ? [
          {
            name: "Recorded payments this month",
            value: w.upgraded ? money(series[5].amount) : "—",
            unit: "LAK",
            icon: Wallet,
            color: "purple",
          },
          {
            name: "Outstanding",
            value: money(
              inv.reduce(
                (sum, invoice) => sum + invoiceBalance(invoice, payments.data),
                0,
              ),
            ),
            unit: "LAK",
            icon: Receipt,
            color: "amber",
          },
        ]
      : []),
  ];
  const invoiceStatus = (invoice: (typeof inv)[number]) => {
    const balance = invoiceBalance(invoice, payments.data);
    return balance === 0
      ? "paid"
      : balance < invoice.total_lak
        ? "partial"
        : "unpaid";
  };
  const viewAll = (path: string) => (
    <Link className="dashboard-view-all" to={"/" + path}>
      {t("View all")}
      <ArrowRight size={14} />
    </Link>
  );
  return (
    <div className="approved-dashboard">
      <div className="dashboard-toolbar">
        <p>{t("A clear view of your rooms, tenants and rental income.")}</p>
        <div>
          {finance && (
            <label className="dashboard-period">
              <span>{t("Month")}</span>
              <input
                type="month"
                value={month}
                required
                onChange={(event) => {
                  if (/^\d{4}-\d{2}$/.test(event.target.value))
                    setMonth(event.target.value);
                }}
              />
            </label>
          )}
          {finance && w.canWrite && (
            <Button asChild>
              <Link to="/tenants?add=1">
                <Plus size={17} />
                {t("Add tenant")}
              </Link>
            </Button>
          )}
        </div>
      </div>
      <div className="kpi-grid">
        {kpis.map((item) => (
          <div className={"kpi " + item.color} key={item.name}>
            <div className="kpi-label">
              <span>{t(item.name)}</span>
              <span className="kpi-icon">
                <item.icon size={19} />
              </span>
            </div>
            <strong>
              {item.value}
              <small>{t(item.unit)}</small>
            </strong>
            {item.name === "Recorded payments this month" && (
              <span className="kpi-period">{month}</span>
            )}
          </div>
        ))}
      </div>
      <div className="dashboard-overview-grid">
        {finance && (
          <Panel
            title={t("Recorded rental income")}
            action={
              <span className="dashboard-caption">
                {series[0].month} — {month} · {t("LAK")}
              </span>
            }
          >
            {w.upgraded ? (
              <ReceiptChart series={series} />
            ) : (
              <Notice>
                {t(
                  "Backend update required for this feature. Existing records remain available.",
                )}
              </Notice>
            )}
          </Panel>
        )}
        <Panel title={t("Room occupancy")} action={viewAll("rooms")}>
          <div className="occupancy-chart">
            <div
              className="donut"
              style={{ "--occupancy": `${occupancy}%` } as CSSProperties}
            >
              <div>
                <strong>{occupancy}%</strong>
                <small>{t("Occupancy")}</small>
              </div>
            </div>
            <div className="legend">
              <p>
                <i className="dot green" />
                {t("Occupied")}
                <b>{occupied}</b>
              </p>
              <p>
                <i className="dot amber" />
                {t("Vacant")}
                <b>{vacant}</b>
              </p>
              {other > 0 && (
                <p>
                  <i className="dot" />
                  {t("Other room statuses")}
                  <b>{other}</b>
                </p>
              )}
            </div>
          </div>
          {!list.length && (
            <p className="dashboard-caption">
              {t(
                "No rooms yet. Add your first property and rooms to get started.",
              )}
            </p>
          )}
        </Panel>
      </div>
      {finance && (
        <div className="dashboard-bottom-grid">
          <Panel title={t("Recent invoices")} action={viewAll("billing")}>
            {inv.length ? (
              <>
                <div className="table-scroll dashboard-invoice-table">
                  <table>
                    <thead>
                      <tr>
                        {[
                          "Room number",
                          "Tenants",
                          "Month",
                          "Total",
                          "Status",
                        ].map((label) => (
                          <th key={label}>{t(label)}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {inv.slice(0, 5).map((invoice) => (
                        <tr key={invoice.id}>
                          <td>{invoice.rooms.room_no}</td>
                          <td>{invoice.tenants?.name || "—"}</td>
                          <td>{invoice.month.slice(0, 7)}</td>
                          <td className="money">
                            {money(invoice.total_lak)} {t("LAK")}
                          </td>
                          <td>
                            <span className={"badge " + invoiceStatus(invoice)}>
                              {t(invoiceStatus(invoice))}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                <div className="dashboard-invoice-cards">
                  {inv.slice(0, 5).map((invoice) => (
                    <div className="dashboard-invoice-card" key={invoice.id}>
                      <div>
                        <strong>
                          {t("Room number")} {invoice.rooms.room_no}
                        </strong>
                        <span>{invoice.tenants?.name || "—"}</span>
                        <small>{invoice.month.slice(0, 7)}</small>
                      </div>
                      <div>
                        <b>
                          {money(invoice.total_lak)} {t("LAK")}
                        </b>
                        <span className={"badge " + invoiceStatus(invoice)}>
                          {t(invoiceStatus(invoice))}
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </>
            ) : (
              <Empty />
            )}
          </Panel>
          <Panel title={t("Needs attention")}>
            <DashboardTasks
              unpaid={
                inv.filter(
                  (invoice) => invoiceBalance(invoice, payments.data) > 0,
                ).length
              }
              roomIds={new Set(list.map((room) => room.id))}
            />
          </Panel>
        </div>
      )}
    </div>
  );
}
