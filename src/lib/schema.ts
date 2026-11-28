import type { Database, Json } from "./database.types";
export type BaseRow = { id: string; org_id: string; created_at: string };
export type OperationRows = {
  contracts: BaseRow & {
    tenant_id: string;
    room_id: string;
    start_date: string;
    end_date: string | null;
    rent_lak: number;
    notes: string | null;
    status: string;
  };
  reservations: BaseRow & {
    room_id: string;
    guest_name: string;
    phone: string | null;
    check_in: string;
    check_out: string;
    status: string;
    notes: string | null;
  };
  deposits: BaseRow & {
    tenant_id: string;
    amount_lak: number;
    status: string;
    notes: string | null;
  };
  expenses: BaseRow & {
    property_id: string;
    title: string;
    category: string;
    amount_lak: number;
    spent_on: string;
    notes: string | null;
  };
  maintenance: BaseRow & {
    property_id: string;
    room_id: string | null;
    title: string;
    description: string | null;
    status: string;
  };
  notifications: BaseRow & {
    title: string;
    body: string;
    read_at: string | null;
    user_id: string;
  };
  payments: BaseRow & {
    invoice_id: string;
    amount_lak: number;
    method: string;
    reference: string | null;
    received_at: string;
    received_by: string;
    request_id: string;
  };
  invitations: BaseRow & {
    email: string;
    role: string;
    tenant_id: string | null;
    expires_at: string;
    accepted_at: string | null;
    created_by: string;
  };
  tenant_users: { user_id: string; tenant_id: string; org_id: string };
  profiles: {
    id: string;
    full_name: string;
    phone: string;
    language: string;
    terms_accepted_at: string;
  };
};
type Table<T> = {
  Row: T;
  Insert: Partial<T>;
  Update: Partial<T>;
  Relationships: [];
};
type Public = Database["public"];
export type AppDatabase = Omit<Database, "public"> & {
  public: Omit<Public, "Tables"> & {
    Tables: Omit<Public["Tables"], "properties"> & {
      properties: {
        Row: Public["Tables"]["properties"]["Row"] & PropertyDetails;
        Insert: Public["Tables"]["properties"]["Insert"] &
          Partial<PropertyDetails>;
        Update: Public["Tables"]["properties"]["Update"] &
          Partial<PropertyDetails>;
        Relationships: Public["Tables"]["properties"]["Relationships"];
      };
    } & { [K in keyof OperationRows]: Table<OperationRows[K]> };
  };
};
export type Row<K extends keyof Public["Tables"]> =
  AppDatabase["public"]["Tables"][K]["Row"];
export type PropertyDetails = {
  country: string;
  province: string;
  district: string;
  property_type: string;
  planned_rooms: number;
  property_status: string;
};
export type Onboarding = {
  terms_accepted: boolean;
  full_name: string;
  phone: string;
  property_name: string;
  country: string;
  province: string;
  district: string;
  property_type: string;
  planned_rooms: number;
  property_status: string;
};
export type Capability = { version: number };
export type JsonValue = Json;
