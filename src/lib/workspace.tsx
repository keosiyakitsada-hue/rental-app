import { createContext, useContext, useState, type ReactNode } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useAuth } from "./auth";
import { Loading, ErrorBox } from "../components/common";
import { result, sb, rpc, allRows } from "./supabase";
import { readPreference, writePreference } from "./preferences";
import { subscriptionActive } from "./utils";
import type { Row, Capability } from "./schema";
export const queryKeys = {
  members: (uid: string) => ["members", uid],
  properties: (uid: string, org: string) => ["properties", uid, org],
};
export function useMemberships() {
  const { session } = useAuth();
  return useQuery({
    queryKey: queryKeys.members(session!.user.id),
    queryFn: () =>
      result(
        sb
          .from("org_members")
          .select("role,org_id,organizations(id,name)")
          .order("created_at"),
      ),
    enabled: !!session,
    staleTime: 0,
    refetchOnWindowFocus: true,
    refetchInterval: 60_000,
  });
}
export function useCapabilities() {
  return useQuery({
    queryKey: ["capabilities"],
    queryFn: async () => {
      try {
        return await rpc<Capability>("homora_capabilities");
      } catch (e) {
        if ((e as { code?: string }).code === "PGRST202") return null;
        throw e;
      }
    },
    staleTime: 60_000,
  });
}
type Workspace = {
  orgId: string;
  orgName: string;
  role: string;
  propertyId: string;
  setPropertyId: (id: string) => void;
  setOrgId: (id: string) => void;
  members: NonNullable<ReturnType<typeof useMemberships>["data"]>;
  properties: Row<"properties">[];
  canWrite: boolean;
  isAdmin: boolean;
  subscription: Row<"subscriptions"> | null;
  upgraded: boolean;
  userId: string;
  refresh: () => void;
};
const Context = createContext<Workspace | null>(null);
export function WorkspaceProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const userId = session!.user.id;
  const members = useMemberships().data || [];
  const [selectedOrg, setSelectedOrg] = useState(() =>
    readPreference("org", ""),
  );
  const current = members.find((m) => m.org_id === selectedOrg) || members[0];
  const orgId = current?.org_id || "";
  const [selection, setSelection] = useState({
    orgId,
    propertyId: readPreference("property_" + orgId, ""),
  });
  const propertiesQuery = useQuery({
    queryKey: queryKeys.properties(userId, orgId),
    queryFn: () =>
      result(
        sb.from("properties").select("*").eq("org_id", orgId).order("name"),
      ),
    enabled: !!orgId,
  });
  const properties = propertiesQuery.data || [];
  const propertyId =
    selection.orgId === orgId &&
    properties.some((p) => p.id === selection.propertyId)
      ? selection.propertyId
      : "";
  const sub = useQuery({
    queryKey: ["subscription", userId, orgId],
    queryFn: () =>
      result(
        sb.from("subscriptions").select("*").eq("org_id", orgId).maybeSingle(),
      ),
    enabled: !!orgId,
  });
  const admin = useQuery({
    queryKey: ["admin", userId],
    queryFn: () => rpc<boolean>("is_platform_admin"),
  });
  const capabilities = useCapabilities();
  const cache = useQueryClient();
  const refresh = () => {
    void cache.invalidateQueries();
  };
  if (
    propertiesQuery.isPending ||
    sub.isPending ||
    admin.isPending ||
    capabilities.isPending
  )
    return <Loading />;
  if (propertiesQuery.error || sub.error || admin.error || capabilities.error)
    return (
      <ErrorBox
        error={
          propertiesQuery.error ||
          sub.error ||
          admin.error ||
          capabilities.error
        }
        retry={refresh}
      />
    );
  return (
    <Context.Provider
      value={{
        orgId,
        orgName: current?.organizations?.name || "",
        role: current?.role || "",
        propertyId,
        setPropertyId: (id) => {
          setSelection({ orgId, propertyId: id });
          writePreference("property_" + orgId, id);
        },
        setOrgId: (id) => {
          setSelectedOrg(id);
          writePreference("org", id);
          setSelection({
            orgId: id,
            propertyId: readPreference("property_" + id, ""),
          });
        },
        members,
        properties,
        canWrite:
          !!current &&
          ["owner", "manager"].includes(current.role) &&
          subscriptionActive(sub.data),
        isAdmin: admin.data === true,
        subscription: sub.data || null,
        upgraded: !!capabilities.data?.version,
        userId,
        refresh,
      }}
    >
      {children}
    </Context.Provider>
  );
}
export function useWorkspace() {
  const ctx = useContext(Context);
  if (!ctx) throw new Error("Workspace provider missing");
  return ctx;
}
export function useRooms() {
  const { orgId, userId, propertyId } = useWorkspace();
  return useQuery({
    queryKey: ["rooms", userId, orgId, propertyId],
    queryFn: () => {
      let q = sb.from("rooms").select("*").eq("org_id", orgId).order("room_no");
      if (propertyId) q = q.eq("property_id", propertyId);
      return allRows((from, to) => q.order("id").range(from, to));
    },
  });
}
export function useTenants() {
  const { orgId, userId, propertyId } = useWorkspace();
  return useQuery({
    queryKey: ["tenants", userId, orgId, propertyId],
    queryFn: () => {
      let q = sb
        .from("tenants")
        .select("*,rooms!inner(room_no,property_id)")
        .eq("org_id", orgId)
        .order("created_at", { ascending: false });
      if (propertyId) q = q.eq("rooms.property_id", propertyId);
      return allRows((from, to) => q.order("id").range(from, to));
    },
  });
}
export function useInvoices() {
  const { orgId, userId, propertyId, role } = useWorkspace();
  return useQuery({
    queryKey: ["invoices", userId, orgId, propertyId],
    queryFn: async () => {
      let q = sb
        .from("invoices")
        .select("*,rooms!inner(room_no,property_id),tenants(name,phone)")
        .eq("org_id", orgId)
        .order("month", { ascending: false });
      if (propertyId) q = q.eq("rooms.property_id", propertyId);
      return allRows((from, to) => q.order("id").range(from, to));
    },
    enabled: ["owner", "manager"].includes(role),
  });
}
export function canAccess(path: string, role: string, isAdmin: boolean) {
  if (path === "admin") return isAdmin;
  if (
    [
      "dashboard",
      "rooms",
      "properties",
      "maintenance",
      "notifications",
      "settings",
    ].includes(path)
  )
    return ["owner", "manager", "staff"].includes(role);
  if (["subscription", "staff"].includes(path)) return role === "owner";
  return ["owner", "manager"].includes(role);
}
