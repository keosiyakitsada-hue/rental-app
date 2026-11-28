export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[];

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.18";
  };
  public: {
    Tables: {
      invoices: {
        Row: {
          created_at: string;
          elec_lak: number;
          elec_units: number;
          id: string;
          month: string;
          org_id: string;
          paid_at: string | null;
          rent_lak: number;
          room_id: string;
          status: string;
          tenant_id: string | null;
          total_lak: number;
          water_lak: number;
          water_units: number;
        };
        Insert: {
          created_at?: string;
          elec_lak?: number;
          elec_units?: number;
          id?: string;
          month: string;
          org_id: string;
          paid_at?: string | null;
          rent_lak?: number;
          room_id: string;
          status?: string;
          tenant_id?: string | null;
          total_lak: number;
          water_lak?: number;
          water_units?: number;
        };
        Update: {
          created_at?: string;
          elec_lak?: number;
          elec_units?: number;
          id?: string;
          month?: string;
          org_id?: string;
          paid_at?: string | null;
          rent_lak?: number;
          room_id?: string;
          status?: string;
          tenant_id?: string | null;
          total_lak?: number;
          water_lak?: number;
          water_units?: number;
        };
        Relationships: [
          {
            foreignKeyName: "invoices_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "invoices_tenant_id_fkey";
            columns: ["tenant_id"];
            isOneToOne: false;
            referencedRelation: "tenants";
            referencedColumns: ["id"];
          },
        ];
      };
      meter_readings: {
        Row: {
          created_at: string;
          elec_curr: number;
          elec_prev: number;
          id: string;
          month: string;
          org_id: string;
          room_id: string;
          water_curr: number;
          water_prev: number;
        };
        Insert: {
          created_at?: string;
          elec_curr: number;
          elec_prev?: number;
          id?: string;
          month: string;
          org_id: string;
          room_id: string;
          water_curr: number;
          water_prev?: number;
        };
        Update: {
          created_at?: string;
          elec_curr?: number;
          elec_prev?: number;
          id?: string;
          month?: string;
          org_id?: string;
          room_id?: string;
          water_curr?: number;
          water_prev?: number;
        };
        Relationships: [
          {
            foreignKeyName: "meter_readings_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "meter_readings_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
      org_members: {
        Row: {
          created_at: string;
          org_id: string;
          role: string;
          user_id: string;
        };
        Insert: {
          created_at?: string;
          org_id: string;
          role: string;
          user_id: string;
        };
        Update: {
          created_at?: string;
          org_id?: string;
          role?: string;
          user_id?: string;
        };
        Relationships: [
          {
            foreignKeyName: "org_members_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      organizations: {
        Row: {
          created_at: string;
          created_by: string;
          id: string;
          name: string;
        };
        Insert: {
          created_at?: string;
          created_by: string;
          id?: string;
          name: string;
        };
        Update: {
          created_at?: string;
          created_by?: string;
          id?: string;
          name?: string;
        };
        Relationships: [];
      };
      payment_submissions: {
        Row: {
          amount_lak: number;
          created_at: string;
          id: string;
          note: string | null;
          org_id: string;
          plan_id: string;
          reviewed_at: string | null;
          reviewed_by: string | null;
          slip_path: string;
          status: string;
          submitted_by: string;
        };
        Insert: {
          amount_lak: number;
          created_at?: string;
          id?: string;
          note?: string | null;
          org_id: string;
          plan_id: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          slip_path: string;
          status?: string;
          submitted_by?: string;
        };
        Update: {
          amount_lak?: number;
          created_at?: string;
          id?: string;
          note?: string | null;
          org_id?: string;
          plan_id?: string;
          reviewed_at?: string | null;
          reviewed_by?: string | null;
          slip_path?: string;
          status?: string;
          submitted_by?: string;
        };
        Relationships: [
          {
            foreignKeyName: "payment_submissions_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "payment_submissions_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      plans: {
        Row: {
          active: boolean;
          code: string;
          features: Json;
          id: string;
          max_rooms: number | null;
          name: string;
          price_lak: number;
        };
        Insert: {
          active?: boolean;
          code: string;
          features?: Json;
          id?: string;
          max_rooms?: number | null;
          name: string;
          price_lak?: number;
        };
        Update: {
          active?: boolean;
          code?: string;
          features?: Json;
          id?: string;
          max_rooms?: number | null;
          name?: string;
          price_lak?: number;
        };
        Relationships: [];
      };
      platform_admins: {
        Row: {
          user_id: string;
        };
        Insert: {
          user_id: string;
        };
        Update: {
          user_id?: string;
        };
        Relationships: [];
      };
      properties: {
        Row: {
          address: string | null;
          created_at: string;
          elec_rate: number;
          id: string;
          name: string;
          org_id: string;
          water_rate: number;
        };
        Insert: {
          address?: string | null;
          created_at?: string;
          elec_rate?: number;
          id?: string;
          name: string;
          org_id: string;
          water_rate?: number;
        };
        Update: {
          address?: string | null;
          created_at?: string;
          elec_rate?: number;
          id?: string;
          name?: string;
          org_id?: string;
          water_rate?: number;
        };
        Relationships: [
          {
            foreignKeyName: "properties_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
        ];
      };
      rooms: {
        Row: {
          created_at: string;
          id: string;
          org_id: string;
          property_id: string;
          rent_lak: number;
          room_no: string;
          status: string;
        };
        Insert: {
          created_at?: string;
          id?: string;
          org_id: string;
          property_id: string;
          rent_lak?: number;
          room_no: string;
          status?: string;
        };
        Update: {
          created_at?: string;
          id?: string;
          org_id?: string;
          property_id?: string;
          rent_lak?: number;
          room_no?: string;
          status?: string;
        };
        Relationships: [
          {
            foreignKeyName: "rooms_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "rooms_property_id_fkey";
            columns: ["property_id"];
            isOneToOne: false;
            referencedRelation: "properties";
            referencedColumns: ["id"];
          },
        ];
      };
      subscriptions: {
        Row: {
          current_period_end: string | null;
          id: string;
          org_id: string;
          plan_id: string;
          status: string;
          trial_ends_at: string | null;
          updated_at: string;
        };
        Insert: {
          current_period_end?: string | null;
          id?: string;
          org_id: string;
          plan_id: string;
          status: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Update: {
          current_period_end?: string | null;
          id?: string;
          org_id?: string;
          plan_id?: string;
          status?: string;
          trial_ends_at?: string | null;
          updated_at?: string;
        };
        Relationships: [
          {
            foreignKeyName: "subscriptions_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: true;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "subscriptions_plan_id_fkey";
            columns: ["plan_id"];
            isOneToOne: false;
            referencedRelation: "plans";
            referencedColumns: ["id"];
          },
        ];
      };
      tenants: {
        Row: {
          active: boolean;
          created_at: string;
          end_date: string | null;
          id: string;
          name: string;
          org_id: string;
          phone: string | null;
          room_id: string;
          start_date: string;
        };
        Insert: {
          active?: boolean;
          created_at?: string;
          end_date?: string | null;
          id?: string;
          name: string;
          org_id: string;
          phone?: string | null;
          room_id: string;
          start_date?: string;
        };
        Update: {
          active?: boolean;
          created_at?: string;
          end_date?: string | null;
          id?: string;
          name?: string;
          org_id?: string;
          phone?: string | null;
          room_id?: string;
          start_date?: string;
        };
        Relationships: [
          {
            foreignKeyName: "tenants_org_id_fkey";
            columns: ["org_id"];
            isOneToOne: false;
            referencedRelation: "organizations";
            referencedColumns: ["id"];
          },
          {
            foreignKeyName: "tenants_room_id_fkey";
            columns: ["room_id"];
            isOneToOne: false;
            referencedRelation: "rooms";
            referencedColumns: ["id"];
          },
        ];
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      approve_payment: { Args: { p_submission: string }; Returns: undefined };
      create_organization: { Args: { p_name: string }; Returns: string };
      has_role: {
        Args: { p_org: string; p_roles: string[] };
        Returns: boolean;
      };
      is_member: { Args: { p_org: string }; Returns: boolean };
      is_platform_admin: { Args: never; Returns: boolean };
      reject_payment: {
        Args: { p_note?: string; p_submission: string };
        Returns: undefined;
      };
      subscription_active: { Args: { p_org: string }; Returns: boolean };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
};

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">;

type DefaultSchema = DatabaseWithoutInternals[Extract<
  keyof Database,
  "public"
>];

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R;
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R;
      }
      ? R
      : never
    : never;

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I;
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I;
      }
      ? I
      : never
    : never;

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    keyof DefaultSchema["Tables"] | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U;
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U;
      }
      ? U
      : never
    : never;

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    keyof DefaultSchema["Enums"] | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never;

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals;
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals;
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never;

export const Constants = {
  public: {
    Enums: {},
  },
} as const;
