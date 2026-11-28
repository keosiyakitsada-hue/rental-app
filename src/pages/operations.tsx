import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { Plus, Pencil } from "lucide-react";
import { useWorkspace, useRooms, useTenants } from "../lib/workspace";
import type { OperationRows } from "../lib/schema";
import { sb, result, allRows } from "../lib/supabase";
import { today, money } from "../lib/utils";
import { Panel, Notice, Loading, ErrorBox, Empty } from "../components/common";
import { DataForm, type FormField } from "../components/data-form";
import { Dialog } from "../components/ui/dialog";
import { Button } from "../components/ui/button";
export type ModuleName =
  "contracts" | "reservations" | "deposits" | "expenses" | "maintenance";
const names: Record<ModuleName, string> = {
  contracts: "Contracts",
  reservations: "Reservations",
  deposits: "Deposits",
  expenses: "Expenses",
  maintenance: "Maintenance",
};
type RecordRow = { id: string; org_id: string; [key: string]: unknown };
export function useOperationRows(module: ModuleName) {
  const w = useWorkspace();
  return useQuery({
    queryKey: [module, w.userId, w.orgId],
    queryFn: () =>
      allRows((from, to) =>
        sb
          .from(module)
          .select("*")
          .eq("org_id", w.orgId)
          .order("created_at", { ascending: false })
          .order("id")
          .range(from, to),
      ),
    enabled: w.upgraded,
  });
}
export function OperationsPage({ module }: { module: ModuleName }) {
  const { t } = useTranslation();
  const w = useWorkspace();
  const rooms = useRooms(),
    tenants = useTenants(),
    q = useOperationRows(module);
  const [editing, setEditing] = useState<RecordRow | null | undefined>(
    undefined,
  );
  if (!w.upgraded)
    return (
      <Notice>
        {t(
          "Backend update required for this feature. Existing records remain available.",
        )}
      </Notice>
    );
  if (q.isPending || rooms.isPending || tenants.isPending) return <Loading />;
  if (q.error || rooms.error || tenants.error)
    return <ErrorBox error={q.error || rooms.error || tenants.error} />;
  const roomOptions = (rooms.data || []).map((r) => ({
    value: r.id,
    label: r.room_no,
  }));
  const tenantOptions = (tenants.data || [])
    .filter((x) => x.active || x.id === editing?.tenant_id)
    .map((x) => ({ value: x.id, label: x.name + " · " + x.rooms.room_no }));
  const field = (
    name: string,
    label: string,
    type: FormField["type"] = "text",
    extra: Partial<FormField> = {},
  ): FormField => ({ name, label, type, ...extra });
  const room = field("room_id", "Room number", "select", {
    options: roomOptions,
  });
  const tenant = field("tenant_id", "Tenants", "select", {
    options: tenantOptions,
  });
  const status = (values: string[], value: string) =>
    field("status", "Status", "select", {
      options: values.map((v) => ({ value: v, label: v })),
      defaultValue: value,
    });
  const notes = field("notes", "Notes", "textarea", { required: false });
  const amount = field("amount_lak", "Amount", "number", { min: 1 });
  const property = field("property_id", "Properties", "select", {
    options: w.properties.map((p) => ({ value: p.id, label: p.name })),
    defaultValue: w.propertyId,
  });
  const definitions: Record<ModuleName, FormField[]> = {
    contracts: [
      tenant,
      room,
      field("start_date", "Start date", "date", { defaultValue: today() }),
      field("end_date", "End date", "date", { required: false }),
      field("rent_lak", "Monthly rent", "number"),
      status(["active", "ended"], "active"),
      notes,
    ],
    reservations: [
      room,
      field("guest_name", "Guest name"),
      field("phone", "Phone", "tel", { required: false }),
      field("check_in", "Check in", "date", { defaultValue: today() }),
      field("check_out", "Check out", "date"),
      status(["confirmed", "completed", "cancelled"], "confirmed"),
      notes,
    ],
    deposits: [tenant, amount, status(["held", "refunded"], "held"), notes],
    expenses: [
      property,
      field("title", "Title"),
      field("category", "Category"),
      amount,
      field("spent_on", "Date", "date", { defaultValue: today() }),
      notes,
    ],
    maintenance: [
      property,
      { ...room, required: false },
      field("title", "Title"),
      field("description", "Description", "textarea", { required: false }),
      status(["open", "in_progress", "completed", "cancelled"], "open"),
    ],
  };
  const fields = definitions[module];
  const records = (q.data || []) as unknown as RecordRow[];
  const filtered = w.propertyId
    ? records.filter((r) =>
        r.property_id
          ? r.property_id === w.propertyId
          : r.room_id
            ? roomOptions.some((x) => x.value === r.room_id)
            : (tenants.data || []).some((x) => x.id === r.tenant_id),
      )
    : records;
  const display = (name: string, value: unknown) =>
    name === "room_id"
      ? roomOptions.find((r) => r.value === value)?.label || "—"
      : name === "tenant_id"
        ? (tenants.data || []).find((x) => x.id === value)?.name || "—"
        : name === "property_id"
          ? w.properties.find((p) => p.id === value)?.name || "—"
          : name.endsWith("_lak")
            ? money(Number(value))
            : name === "status"
              ? t(String(value ?? "—"))
              : String(value ?? "—");
  return (
    <>
      <Panel
        title={t(names[module])}
        action={
          w.canWrite && (
            <Button onClick={() => setEditing(null)}>
              <Plus size={16} />
              {t("Add")}
            </Button>
          )
        }
      >
        <div className="table-scroll">
          <table>
            <thead>
              <tr>
                {fields
                  .filter((f) => f.type !== "textarea")
                  .map((f) => (
                    <th key={f.name}>{t(f.label)}</th>
                  ))}
                {w.canWrite && <th>{t("Edit")}</th>}
              </tr>
            </thead>
            <tbody>
              {filtered.map((row) => (
                <tr key={row.id}>
                  {fields
                    .filter((f) => f.type !== "textarea")
                    .map((f) => (
                      <td key={f.name}>
                        {f.name === "status" ? (
                          <span className="badge">
                            {display(f.name, row[f.name])}
                          </span>
                        ) : (
                          display(f.name, row[f.name])
                        )}
                      </td>
                    ))}
                  {w.canWrite && (
                    <td>
                      <Button
                        variant="ghost"
                        size="icon"
                        aria-label={t("Edit")}
                        onClick={() => setEditing(row)}
                      >
                        <Pencil size={16} />
                      </Button>
                    </td>
                  )}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!filtered.length && <Empty />}
      </Panel>
      <Dialog
        open={editing !== undefined}
        onOpenChange={() => setEditing(undefined)}
        title={t(editing ? "Edit" : "Add") + " · " + t(names[module])}
      >
        {editing !== undefined && (
          <DataForm
            key={editing?.id || "new"}
            fields={fields}
            initial={
              editing
                ? Object.fromEntries(
                    fields.map((f) => [f.name, String(editing[f.name] ?? "")]),
                  )
                : {}
            }
            onSubmit={async (v) => {
              const payload: Record<string, string | number | null> = {};
              for (const f of fields)
                payload[f.name] =
                  f.type === "number" ? Number(v[f.name]) : v[f.name] || null;
              if (editing)
                await result(
                  sb
                    .from(module)
                    .update(payload as Partial<OperationRows[ModuleName]>)
                    .eq("org_id", w.orgId)
                    .eq("id", editing.id)
                    .select()
                    .single(),
                );
              else
                await result(
                  sb
                    .from(module)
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
