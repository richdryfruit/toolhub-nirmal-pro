export type Json =
  | string
  | number
  | boolean
  | null
  | { [key: string]: Json | undefined }
  | Json[]

export type Database = {
  // Allows to automatically instantiate createClient with right options
  // instead of createClient<Database, { PostgrestVersion: 'XX' }>(URL, KEY)
  __InternalSupabase: {
    PostgrestVersion: "14.5"
  }
  public: {
    Tables: {
      bosch_products: {
        Row: {
          brand: string
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no: string
          price?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      catalogues: {
        Row: {
          brand: string
          category: string
          created_at: string
          description: string
          id: string
          pdf_path: string
          sort_order: number
          title: string
          updated_at: string
          year: string | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          category: string
          created_at?: string
          description?: string
          id?: string
          pdf_path: string
          sort_order?: number
          title: string
          updated_at?: string
          year?: string | null
        }
        Update: {
          brand?: string
          category?: string
          created_at?: string
          description?: string
          id?: string
          pdf_path?: string
          sort_order?: number
          title?: string
          updated_at?: string
          year?: string | null
        }
        Relationships: []
      }
      de_neers_products: {
        Row: {
          brand: string
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no: string
          price?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      jhalani_products: {
        Row: {
          brand: string
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no: string
          price?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      kpt_products: {
        Row: {
          brand: string
          category: string | null
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          item_name: string | null
          model_no: string
          mrp: number | null
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          category?: string | null
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          item_name?: string | null
          model_no: string
          mrp?: number | null
          price?: number | null
        }
        Update: {
          brand?: string
          category?: string | null
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          item_name?: string | null
          model_no?: string
          mrp?: number | null
          price?: number | null
        }
        Relationships: []
      }
      kristeel_products: {
        Row: {
          brand: string
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no: string
          price?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      meco_products: {
        Row: {
          brand: string
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no: string
          price?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      multitec_products: {
        Row: {
          brand: string
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no: string
          price?: number | null
        }
        Update: {
          brand?: string
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      price_list: {
        Row: {
          brand: string
          company: string
          created_at: string
          id: string
          model_no: string
          price: string | null
          standard_qty: string | null
        }
        ComputedFields: never
        Insert: {
          brand: string
          company: string
          created_at?: string
          id?: string
          model_no: string
          price?: string | null
          standard_qty?: string | null
        }
        Update: {
          brand?: string
          company?: string
          created_at?: string
          id?: string
          model_no?: string
          price?: string | null
          standard_qty?: string | null
        }
        Relationships: []
      }
      price_list_history: {
        Row: {
          company_name: string
          file_name: string
          id: string
          inserted_ids: NonNullable<Json>
          performed_at: string
          rows_before: NonNullable<Json>
          summary: NonNullable<Json>
          table_name: string
          undone_at: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          file_name: string
          id?: string
          inserted_ids?: NonNullable<Json>
          performed_at?: string
          rows_before?: NonNullable<Json>
          summary?: NonNullable<Json>
          table_name: string
          undone_at?: string | null
        }
        Update: {
          company_name?: string
          file_name?: string
          id?: string
          inserted_ids?: NonNullable<Json>
          performed_at?: string
          rows_before?: NonNullable<Json>
          summary?: NonNullable<Json>
          table_name?: string
          undone_at?: string | null
        }
        Relationships: []
      }
      quote_history: {
        Row: {
          company_name: string
          created_at: string
          delivery_address: string | null
          dispatch_status: string | null
          dispatched_at: string | null
          firm: string
          follow_up_due_at: string | null
          followup_sent_at: string | null
          grand_total: number | null
          id: string
          mode: string
          notes: string | null
          packed_items: Json | null
          quotation_snapshot: Json | null
          recipient_email: string | null
          recipient_phone: string | null
          status: string
          status_manually_set: boolean
          status_updated_at: string
          tally_synced: boolean
          tally_synced_at: string | null
          tracking_notes: string | null
          tracking_token: string | null
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          delivery_address?: string | null
          dispatch_status?: string | null
          dispatched_at?: string | null
          firm: string
          follow_up_due_at?: string | null
          followup_sent_at?: string | null
          grand_total?: number | null
          id?: string
          mode: string
          notes?: string | null
          packed_items?: Json | null
          quotation_snapshot?: Json | null
          recipient_email?: string | null
          recipient_phone?: string | null
          status?: string
          status_manually_set?: boolean
          status_updated_at?: string
          tally_synced?: boolean
          tally_synced_at?: string | null
          tracking_notes?: string | null
          tracking_token?: string | null
        }
        Update: {
          company_name?: string
          created_at?: string
          delivery_address?: string | null
          dispatch_status?: string | null
          dispatched_at?: string | null
          firm?: string
          follow_up_due_at?: string | null
          followup_sent_at?: string | null
          grand_total?: number | null
          id?: string
          mode?: string
          notes?: string | null
          packed_items?: Json | null
          quotation_snapshot?: Json | null
          recipient_email?: string | null
          recipient_phone?: string | null
          status?: string
          status_manually_set?: boolean
          status_updated_at?: string
          tally_synced?: boolean
          tally_synced_at?: string | null
          tracking_notes?: string | null
          tracking_token?: string | null
        }
        Relationships: []
      }
      registered_brand_tables: {
        Row: {
          company_name: string
          created_at: string
          id: string
          is_active: boolean
          table_name: string
        }
        ComputedFields: never
        Insert: {
          company_name: string
          created_at?: string
          id?: string
          is_active?: boolean
          table_name: string
        }
        Update: {
          company_name?: string
          created_at?: string
          id?: string
          is_active?: boolean
          table_name?: string
        }
        Relationships: []
      }
      rfq_inbox: {
        Row: {
          body: string | null
          client_company_name: string | null
          created_at: string
          email_received_at: string | null
          extracted_items: Json | null
          id: string
          recipient_email: string
          sender_email: string | null
          status: string
          subject: string | null
        }
        ComputedFields: never
        Insert: {
          body?: string | null
          client_company_name?: string | null
          created_at?: string
          email_received_at?: string | null
          extracted_items?: Json | null
          id?: string
          recipient_email: string
          sender_email?: string | null
          status?: string
          subject?: string | null
        }
        Update: {
          body?: string | null
          client_company_name?: string | null
          created_at?: string
          email_received_at?: string | null
          extracted_items?: Json | null
          id?: string
          recipient_email?: string
          sender_email?: string | null
          status?: string
          subject?: string | null
        }
        Relationships: []
      }
      site_settings: {
        Row: {
          key: string
          updated_at: string
          value: string
        }
        ComputedFields: never
        Insert: {
          key: string
          updated_at?: string
          value: string
        }
        Update: {
          key?: string
          updated_at?: string
          value?: string
        }
        Relationships: []
      }
      staff_attendance: {
        Row: {
          date: string
          firm: string
          id: string
          marked_at: string
          marked_by: string
          staff_id: string
          status: string
        }
        ComputedFields: never
        Insert: {
          date: string
          firm: string
          id?: string
          marked_at?: string
          marked_by?: string
          staff_id: string
          status: string
        }
        Update: {
          date?: string
          firm?: string
          id?: string
          marked_at?: string
          marked_by?: string
          staff_id?: string
          status?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_attendance_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_members: {
        Row: {
          base_salary: number
          created_at: string
          firm: string
          full_name: string
          id: string
          is_active: boolean
          joined_date: string
        }
        ComputedFields: never
        Insert: {
          base_salary?: number
          created_at?: string
          firm: string
          full_name: string
          id?: string
          is_active?: boolean
          joined_date?: string
        }
        Update: {
          base_salary?: number
          created_at?: string
          firm?: string
          full_name?: string
          id?: string
          is_active?: boolean
          joined_date?: string
        }
        Relationships: []
      }
      staff_misdemeanors: {
        Row: {
          created_at: string
          date: string
          description: string
          id: string
          staff_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          date?: string
          description: string
          id?: string
          staff_id: string
        }
        Update: {
          created_at?: string
          date?: string
          description?: string
          id?: string
          staff_id?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_misdemeanors_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      staff_transactions: {
        Row: {
          amount: number
          created_at: string
          date: string
          id: string
          note: string | null
          staff_id: string
          type: string
        }
        ComputedFields: never
        Insert: {
          amount: number
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          staff_id: string
          type: string
        }
        Update: {
          amount?: number
          created_at?: string
          date?: string
          id?: string
          note?: string | null
          staff_id?: string
          type?: string
        }
        Relationships: [
          {
            foreignKeyName: "staff_transactions_staff_id_fkey"
            columns: ["staff_id"]
            isOneToOne: false
            referencedRelation: "staff_members"
            referencedColumns: ["id"]
          },
        ]
      }
      stanley_products: {
        Row: {
          base_price: number | null
          brand: string
          brand_name: string | null
          category: string | null
          created_at: string
          description: string
          hsn_code: string | null
          id: string
          is_phased_out: boolean
          model_no: string
          price: number | null
        }
        ComputedFields: never
        Insert: {
          base_price?: number | null
          brand?: string
          brand_name?: string | null
          category?: string | null
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          is_phased_out?: boolean
          model_no: string
          price?: number | null
        }
        Update: {
          base_price?: number | null
          brand?: string
          brand_name?: string | null
          category?: string | null
          created_at?: string
          description?: string
          hsn_code?: string | null
          id?: string
          is_phased_out?: boolean
          model_no?: string
          price?: number | null
        }
        Relationships: []
      }
      taparia_products: {
        Row: {
          category: string | null
          created_at: string
          description: string
          id: string
          model_no: string
          price: number | null
          sheet: string
        }
        ComputedFields: never
        Insert: {
          category?: string | null
          created_at?: string
          description?: string
          id?: string
          model_no: string
          price?: number | null
          sheet: string
        }
        Update: {
          category?: string | null
          created_at?: string
          description?: string
          id?: string
          model_no?: string
          price?: number | null
          sheet?: string
        }
        Relationships: []
      }
      user_roles: {
        Row: {
          created_at: string
          id: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        ComputedFields: never
        Insert: {
          created_at?: string
          id?: string
          role: Database["public"]["Enums"]["app_role"]
          user_id: string
        }
        Update: {
          created_at?: string
          id?: string
          role?: Database["public"]["Enums"]["app_role"]
          user_id?: string
        }
        Relationships: []
      }
    }
    Views: {
      [_ in never]: never
    }
    Functions: {
      _validate_brand_table_name: {
        Args: { p_name: string }
        Returns: undefined
      }
      count_table_rows: { Args: { p_table_name: string }; Returns: number }
      create_brand_table: { Args: { p_table_name: string }; Returns: undefined }
      delete_all_rows: { Args: { p_table_name: string }; Returns: undefined }
      drop_brand_table: { Args: { p_table_name: string }; Returns: undefined }
      get_order_tracking: {
        Args: { p_token: string }
        Returns: {
          company_name: string
          created_at: string
          dispatch_status: string
          dispatched_at: string
          firm: string
          tracking_notes: string
        }[]
      }
      has_role: {
        Args: {
          _role: Database["public"]["Enums"]["app_role"]
          _user_id: string
        }
        Returns: boolean
      }
      show_limit: { Args: Record<PropertyKey, never>; Returns: number }
      show_trgm: { Args: { "": string }; Returns: string[] }
    }
    Enums: {
      app_role: "admin" | "user"
    }
    CompositeTypes: {
      [_ in never]: never
    }
  }
}

type DatabaseWithoutInternals = Omit<Database, "__InternalSupabase">

type DefaultSchema = DatabaseWithoutInternals[Extract<keyof Database, "public">]

export type Tables<
  DefaultSchemaTableNameOrOptions extends
    | keyof (DefaultSchema["Tables"] & DefaultSchema["Views"])
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
        DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? (DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"] &
      DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Views"])[TableName] extends {
      Row: infer R
    }
    ? R
    : never
  : DefaultSchemaTableNameOrOptions extends keyof (DefaultSchema["Tables"] &
        DefaultSchema["Views"])
    ? (DefaultSchema["Tables"] &
        DefaultSchema["Views"])[DefaultSchemaTableNameOrOptions] extends {
        Row: infer R
      }
      ? R
      : never
    : never

export type TablesInsert<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Insert: infer I
    }
    ? I
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Insert: infer I
      }
      ? I
      : never
    : never

export type TablesUpdate<
  DefaultSchemaTableNameOrOptions extends
    | keyof DefaultSchema["Tables"]
    | { schema: keyof DatabaseWithoutInternals },
  TableName extends (DefaultSchemaTableNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"]
    : never) = never,
> = DefaultSchemaTableNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaTableNameOrOptions["schema"]]["Tables"][TableName] extends {
      Update: infer U
    }
    ? U
    : never
  : DefaultSchemaTableNameOrOptions extends keyof DefaultSchema["Tables"]
    ? DefaultSchema["Tables"][DefaultSchemaTableNameOrOptions] extends {
        Update: infer U
      }
      ? U
      : never
    : never

export type Enums<
  DefaultSchemaEnumNameOrOptions extends
    | keyof DefaultSchema["Enums"]
    | { schema: keyof DatabaseWithoutInternals },
  EnumName extends (DefaultSchemaEnumNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"]
    : never) = never,
> = DefaultSchemaEnumNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[DefaultSchemaEnumNameOrOptions["schema"]]["Enums"][EnumName]
  : DefaultSchemaEnumNameOrOptions extends keyof DefaultSchema["Enums"]
    ? DefaultSchema["Enums"][DefaultSchemaEnumNameOrOptions]
    : never

export type CompositeTypes<
  PublicCompositeTypeNameOrOptions extends
    | keyof DefaultSchema["CompositeTypes"]
    | { schema: keyof DatabaseWithoutInternals },
  CompositeTypeName extends (PublicCompositeTypeNameOrOptions extends {
    schema: keyof DatabaseWithoutInternals
  }
    ? keyof DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"]
    : never) = never,
> = PublicCompositeTypeNameOrOptions extends {
  schema: keyof DatabaseWithoutInternals
}
  ? DatabaseWithoutInternals[PublicCompositeTypeNameOrOptions["schema"]]["CompositeTypes"][CompositeTypeName]
  : PublicCompositeTypeNameOrOptions extends keyof DefaultSchema["CompositeTypes"]
    ? DefaultSchema["CompositeTypes"][PublicCompositeTypeNameOrOptions]
    : never

export const Constants = {
  public: {
    Enums: {
      app_role: ["admin", "user"],
    },
  },
} as const
