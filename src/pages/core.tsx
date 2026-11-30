import { DashboardIntro } from "../components/dashboard-intro";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Plus, Pencil, DoorOpen, Building2, Users, Wallet } from "lucide-react";
import {
  useWorkspace,
  useRooms,
  useTenants,
  useInvoices,
} from "../lib/workspace";
import { sb, result } from "../lib/supabase";
import type { Row } from "../lib/schema";
import { usePayments, invoiceBalance } from "../lib/finance";
import { money, today } from "../lib/utils";
import { Panel, Empty, Loading, ErrorBox, Notice } from "../components/common";
import { DataForm, type FormField } from "../components/data-form";
import { Dialog } from "../components/ui/dialog";
import { Button } from "../components/ui/button";
export function PropertiesPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const [editing, setEditing] = useState<Row<"properties"> | null | undefined>(
    undefined,
  );
  const fields: FormField[] = [
    { name: "name", label: "Property name" },
    { name: "address", label: "Address", required: false },
    ...(w.upgraded
      ? [
          { name: "country", label: "Country", defaultValue: "Laos" },
          { name: "province", label: "Province" },
          { name: "district", label: "District" },
          {
            name: "property_type",
            label: "Property type",
            type: "select" as const,
            options: ["dormitory", "apartment", "house", "commercial"].map(
              (v) => ({ value: v, label: v }),
            ),
            defaultValue: "dormitory",
          },
          {
            name: "planned_rooms",
            label: "Number of rooms",
            type: "number" as const,
            min: 1,
            defaultValue: "1",
          },
          {
            name: "property_status",
            label: "Property status",
            type: "select" as const,
            options: ["operating", "construction"].map((v) => ({
              value: v,
              label: v,
            })),
            defaultValue: "operating",
          },
        ]
      : []),
    {
      name: "water_rate",
      label: "Water rate",
      type: "number",
      defaultValue: "5000",
    },
    {
      name: "elec_rate",
      label: "Electricity rate",
      type: "number",
      defaultValue: "1500",
    },
  ];
  return (
    <>
      <Panel
        title={t("Properties")}
        action={
          w.canWrite && (
            <Button onClick={() => setEditing(null)}>
              <Plus size={17} />
              {t("Add")}
            </Button>
          )
        }
      >
        {w.properties.length ? (
          <div className="property-grid">
            {w.properties.map((p) => (
              <article className="property-card" key={p.id}>
                <div className="property-symbol">
                  <Building2 size={27} />
                </div>
                <h3>{p.name}</h3>
                <p className="muted">{p.address || "—"}</p>
                <dl>
                  <div>
                    <dt>{t("Water rate")}</dt>
                    <dd>
                      {money(p.water_rate)} {t("LAK")}
                    </dd>
                  </div>
                  <div>
                    <dt>{t("Electricity rate")}</dt>
                    <dd>
                      {money(p.elec_rate)} {t("LAK")}
                    </dd>
                  </div>
                </dl>
                {w.canWrite && (
                  <Button variant="outline" onClick={() => setEditing(p)}>
                    <Pencil size={14} />
                    {t("Edit")}
                  </Button>
                )}
              </article>
            ))}
          </div>
        ) : (
          <Empty />
        )}
      </Panel>
      <Dialog
        open={editing !== undefined}
        onOpenChange={() => setEditing(undefined)}
        title={t(editing ? "Edit" : "Add") + " · " + t("Properties")}
      >
        {editing !== undefined && (
          <DataForm
            key={editing?.id || "new"}
            fields={fields}
            initial={
              editing
                ? {
                    country: editing.country,
                    province: editing.province,
                    district: editing.district,
                    property_type: editing.property_type,
                    planned_rooms: String(editing.planned_rooms),
                    property_status: editing.property_status,
                    name: editing.name,
                    address: editing.address || "",
                    water_rate: String(editing.water_rate),
                    elec_rate: String(editing.elec_rate),
                  }
                : {}
            }
            onSubmit={async (v) => {
              const payload = {
                ...(w.upgraded
                  ? {
                      country: v.country,
                      province: v.province,
                      district: v.district,
                      property_type: v.property_type,
                      planned_rooms: Number(v.planned_rooms),
                      property_status: v.property_status,
                    }
                  : {}),
                name: v.name,
                address: v.address || null,
                water_rate: Number(v.water_rate),
                elec_rate: Number(v.elec_rate),
              };
              if (editing)
                await result(
                  sb
                    .from("properties")
                    .update(payload)
                    .eq("org_id", w.orgId)
                    .eq("id", editing.id)
                    .select()
                    .single(),
                );
              else
                await result(
                  sb
                    .from("properties")
                    .insert({ ...payload, org_id: w.orgId })
                    .select()
                    .single(),
                );
              setEditing(undefined);
              w.refresh();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
export function RoomsPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const q = useRooms();
  const [search, setSearch] = useState(""),
    [editing, setEditing] = useState<Row<"rooms"> | null | undefined>(
      undefined,
    );
  if (q.isPending) return <Loading />;
  if (q.error) return <ErrorBox error={q.error} />;
  const rooms = q.data || [];
  const fields: FormField[] = [
    ...(!editing
      ? [
          {
            name: "property_id",
            label: "Properties",
            type: "select" as const,
            options: w.properties.map((p) => ({ value: p.id, label: p.name })),
            defaultValue: w.propertyId,
          },
        ]
      : []),
    { name: "room_no", label: "Room number" },
    { name: "rent_lak", label: "Monthly rent", type: "number" },
  ];
  return (
    <>
      <div className="mini-stats">
        {[
          [t("Total rooms"), rooms.length, Building2],
          [
            t("Vacant"),
            rooms.filter((r) => r.status === "vacant").length,
            DoorOpen,
          ],
          [
            t("Occupied"),
            rooms.filter((r) => r.status === "occupied").length,
            Users,
          ],
        ].map(([label, value, Icon]) => {
          const I = Icon as typeof Building2;
          return (
            <div key={String(label)}>
              <I size={20} />
              <span>{String(label)}</span>
              <b>{String(value)}</b>
            </div>
          );
        })}
      </div>
      <Panel
        title={t("Rooms")}
        action={
          w.canWrite && (
            <Button onClick={() => setEditing(null)}>
              <Plus size={17} />
              {t("Add")}
            </Button>
          )
        }
      >
        <input
          className="search"
          type="search"
          aria-label={t("Search")}
          placeholder={t("Search")}
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <div className="room-grid">
          {rooms
            .filter((r) =>
              r.room_no.toLowerCase().includes(search.toLowerCase()),
            )
            .map((r) => (
              <article key={r.id} className={"room-card " + r.status}>
                <div className="section-head">
                  <DoorOpen size={22} />
                  <span className={"badge " + r.status}>{t(r.status)}</span>
                </div>
                <h2>{r.room_no}</h2>
                <small className="muted">
                  {w.properties.find((p) => p.id === r.property_id)?.name}
                </small>
                <p>
                  {money(r.rent_lak)} <small>{t("LAK")}</small>
                </p>
                {w.canWrite && (
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setEditing(r)}
                  >
                    <Pencil size={14} />
                    {t("Edit")}
                  </Button>
                )}
              </article>
            ))}
        </div>
        {!rooms.length && <Empty />}
      </Panel>
      <Dialog
        open={editing !== undefined}
        onOpenChange={() => setEditing(undefined)}
        title={t(editing ? "Edit" : "Add") + " · " + t("Rooms")}
      >
        {editing !== undefined && (
          <DataForm
            key={editing?.id || "new"}
            fields={fields}
            initial={
              editing
                ? {
                    room_no: editing.room_no,
                    rent_lak: String(editing.rent_lak),
                  }
                : {}
            }
            onSubmit={async (v) => {
              if (editing)
                await result(
                  sb
                    .from("rooms")
                    .update({
                      room_no: v.room_no,
                      rent_lak: Number(v.rent_lak),
                    })
                    .eq("org_id", w.orgId)
                    .eq("id", editing.id)
                    .select()
                    .single(),
                );
              else
                await result(
                  sb
                    .from("rooms")
                    .insert({
                      org_id: w.orgId,
                      property_id: v.property_id,
                      room_no: v.room_no,
                      rent_lak: Number(v.rent_lak),
                    })
                    .select()
                    .single(),
                );
              setEditing(undefined);
              w.refresh();
            }}
          />
        )}
      </Dialog>
    </>
  );
}
export function TenantsPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const q = useTenants(),
    rooms = useRooms();
  const [open, setOpen] = useState(false),
    [error, setError] = useState<unknown>(null),
    [ending, setEnding] = useState<string | null>(null),
    [pending, setPending] = useState(false);
  if (q.isPending || rooms.isPending) return <Loading />;
  if (q.error || rooms.error)
    return <ErrorBox error={q.error || rooms.error} />;
  const fields: FormField[] = [
    {
      name: "room_id",
      label: "Rooms",
      type: "select",
      options: (rooms.data || [])
        .filter((r) => r.status === "vacant")
        .map((r) => ({ value: r.id, label: r.room_no })),
    },
    { name: "name", label: "Full name" },
    { name: "phone", label: "Phone", type: "tel", required: false },
    {
      name: "start_date",
      label: "Start date",
      type: "date",
      defaultValue: today(),
    },
  ];
  return (
    <>
      {error != null && <ErrorBox error={error} />}
      <Panel
        title={t("Tenants")}
        action={
          w.canWrite && (
            <Button onClick={() => setOpen(true)}>
              <Plus size={17} />
              {t("Add")}
            </Button>
          )
        }
      >
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {[
                  "Name",
                  "Room number",
                  "Phone",
                  "Start date",
                  "Status",
                  "",
                ].map((x) => (
                  <th key={x}>{x ? t(x) : ""}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {q.data?.map((x) => (
                <tr key={x.id}>
                  <td>
                    <b>{x.name}</b>
                  </td>
                  <td>{x.rooms.room_no}</td>
                  <td>{x.phone || "—"}</td>
                  <td>{x.start_date}</td>
                  <td>
                    <span className={"badge " + (x.active ? "occupied" : "")}>
                      {t(x.active ? "Active" : "Inactive")}
                    </span>
                  </td>
                  <td>
                    {w.canWrite && x.active && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setEnding(x.id)}
                      >
                        {t("End tenancy")}
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!q.data?.length && <Empty />}
      </Panel>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title={t("Add") + " · " + t("Tenants")}
      >
        <DataForm
          fields={fields}
          onSubmit={async (v) => {
            await result(
              sb
                .from("tenants")
                .insert({
                  org_id: w.orgId,
                  room_id: v.room_id,
                  name: v.name,
                  phone: v.phone || null,
                  start_date: v.start_date,
                })
                .select()
                .single(),
            );
            setOpen(false);
            w.refresh();
          }}
        />
      </Dialog>
      <Dialog
        open={!!ending}
        onOpenChange={() => setEnding(null)}
        title={t("Confirm end tenancy?")}
      >
        <div className="actions">
          <Button variant="outline" onClick={() => setEnding(null)}>
            {t("Cancel")}
          </Button>
          <Button
            disabled={pending}
            onClick={async () => {
              setPending(true);
              try {
                await result(
                  sb
                    .from("tenants")
                    .update({ active: false, end_date: today() })
                    .eq("org_id", w.orgId)
                    .eq("id", ending!)
                    .select()
                    .single(),
                );
                setEnding(null);
                w.refresh();
              } catch (e) {
                setError(e);
                setEnding(null);
              } finally {
                setPending(false);
              }
            }}
          >
            {t("End tenancy")}
          </Button>
        </div>
      </Dialog>
    </>
  );
}
export function DashboardPage() {
  const { t } = useTranslation();
  const w = useWorkspace();
  const rooms = useRooms(),
    invoices = useInvoices(),
    payments = usePayments();
  if (
    rooms.isPending ||
    (["owner", "manager"].includes(w.role) &&
      (invoices.isPending || (w.upgraded && payments.isPending)))
  )
    return <Loading />;
  if (rooms.error || invoices.error || payments.error)
    return <ErrorBox error={rooms.error || invoices.error || payments.error} />;
  const list = rooms.data || [],
    inv = invoices.data || [],
    occupied = list.filter((r) => r.status === "occupied");
  const finance = ["owner", "manager"].includes(w.role);
  const kpis = [
    ...(finance
      ? [
          {
            name: "Expected rent",
            value: money(occupied.reduce((s, r) => s + r.rent_lak, 0)),
            unit: "LAK",
            color: "blue",
            icon: Wallet,
          },
          {
            name: "Paid invoices this month",
            value: money(
              inv
                .filter(
                  (i) =>
                    i.status === "paid" &&
                    i.month.startsWith(today().slice(0, 7)),
                )
                .reduce((s, i) => s + i.total_lak, 0),
            ),
            unit: "LAK",
            color: "green",
            icon: ReceiptIcon,
          },
          {
            name: "Outstanding",
            value: money(
              inv.reduce((s, i) => s + invoiceBalance(i, payments.data), 0),
            ),
            unit: "LAK",
            color: "red",
            icon: Wallet,
          },
        ]
      : []),
    {
      name: "Occupancy",
      value: list.length
        ? String(Math.round((occupied.length / list.length) * 100))
        : "0",
      unit: "%",
      color: "purple",
      icon: Users,
    },
    {
      name: "Vacant",
      value: String(list.length - occupied.length),
      unit: "Rooms",
      color: "amber",
      icon: DoorOpen,
    },
  ];
  return (
    <>
      <DashboardIntro finance={finance} />
      <div className="kpi-grid">
        {kpis.map((k) => (
          <div key={k.name} className={"kpi " + k.color}>
            <div className="kpi-icon">
              <k.icon size={21} />
            </div>
            <span>{t(k.name)}</span>
            <strong>
              {k.value} <small>{t(k.unit)}</small>
            </strong>
          </div>
        ))}
      </div>
      <div className="dashboard-grid">
        <Panel title={t("Room overview")}>
          <div className="occupancy-chart">
            <div
              className="donut"
              style={
                {
                  "--occupancy": `${list.length ? (occupied.length / list.length) * 100 : 0}%`,
                } as React.CSSProperties
              }
            >
              <div>
                <strong>{list.length}</strong>
                <small>{t("Total rooms")}</small>
              </div>
            </div>
            <div className="legend">
              <p>
                <i className="dot green" />
                {t("Occupied")}
                <b>{occupied.length}</b>
              </p>
              <p>
                <i className="dot amber" />
                {t("Vacant")}
                <b>{list.length - occupied.length}</b>
              </p>
            </div>
          </div>
        </Panel>
        {finance ? (
          <Panel title={t("Recent invoices")}>
            <InvoiceRows invoices={inv.slice(0, 6)} />
          </Panel>
        ) : (
          <Panel title={t("Properties")}>
            {w.properties.map((p) => (
              <p key={p.id}>{p.name}</p>
            ))}
          </Panel>
        )}
      </div>
      {!w.upgraded && (
        <Notice>
          {t(
            "Backend update required for this feature. Existing records remain available.",
          )}
        </Notice>
      )}
    </>
  );
}
import { Receipt as ReceiptIcon } from "lucide-react";
export type InvoiceRow = NonNullable<
  ReturnType<typeof useInvoices>["data"]
>[number];
export function InvoiceRows({ invoices }: { invoices: InvoiceRow[] }) {
  const { t } = useTranslation();
  return invoices.length ? (
    <div className="invoice-rows">
      {invoices.map((i) => (
        <div className="invoice-row" key={i.id}>
          <span className="invoice-icon">
            <ReceiptIcon size={18} />
          </span>
          <div>
            <b>
              {t("Room number")} {i.rooms.room_no}
            </b>
            <small>
              {i.tenants?.name || "—"} · {i.month.slice(0, 7)}
            </small>
          </div>
          <div className="align-right">
            <b>
              {money(i.total_lak)} {t("LAK")}
            </b>
            <small className={"status-text " + i.status}>{t(i.status)}</small>
          </div>
        </div>
      ))}
    </div>
  ) : (
    <Empty />
  );
}
