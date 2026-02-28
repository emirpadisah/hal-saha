export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[];

export interface Database {
  public: {
    Tables: {
      facilities: {
        Row: {
          id: string;
          name: string;
          opening_time: string;
          closing_time: string;
          slot_minutes: number;
          created_at: string;
        };
        Insert: {
          id: string;
          name: string;
          opening_time: string;
          closing_time: string;
          slot_minutes: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          name?: string;
          opening_time?: string;
          closing_time?: string;
          slot_minutes?: number;
          created_at?: string;
        };
      };
      pitches: {
        Row: {
          id: string;
          facility_id: string;
          name: string;
          default_hourly_price: number;
          created_at: string;
        };
        Insert: {
          id?: string;
          facility_id: string;
          name: string;
          default_hourly_price: number;
          created_at?: string;
        };
        Update: {
          id?: string;
          facility_id?: string;
          name?: string;
          default_hourly_price?: number;
          created_at?: string;
        };
      };
      reservation_groups: {
        Row: {
          id: string;
          facility_id: string;
          pitch_id: string;
          date: string;
          start_time: string;
          slot_count: number;
          name: string;
          phone: string | null;
          total_price: number;
          deposit: number;
          note: string | null;
          status: "ACTIVE" | "CANCELLED";
          created_at: string;
        };
        Insert: {
          id?: string;
          facility_id: string;
          pitch_id: string;
          date: string;
          start_time: string;
          slot_count: number;
          name: string;
          phone?: string | null;
          total_price: number;
          deposit?: number;
          note?: string | null;
          status?: "ACTIVE" | "CANCELLED";
          created_at?: string;
        };
        Update: {
          id?: string;
          facility_id?: string;
          pitch_id?: string;
          date?: string;
          start_time?: string;
          slot_count?: number;
          name?: string;
          phone?: string | null;
          total_price?: number;
          deposit?: number;
          note?: string | null;
          status?: "ACTIVE" | "CANCELLED";
          created_at?: string;
        };
      };
      reservation_slots: {
        Row: {
          id: string;
          facility_id: string;
          pitch_id: string;
          date: string;
          slot_start_time: string;
          group_id: string;
          status: "ACTIVE" | "CANCELLED";
          created_at: string;
        };
        Insert: {
          id?: string;
          facility_id: string;
          pitch_id: string;
          date: string;
          slot_start_time: string;
          group_id: string;
          status?: "ACTIVE" | "CANCELLED";
          created_at?: string;
        };
        Update: {
          id?: string;
          facility_id?: string;
          pitch_id?: string;
          date?: string;
          slot_start_time?: string;
          group_id?: string;
          status?: "ACTIVE" | "CANCELLED";
          created_at?: string;
        };
      };
    };
    Views: {
      [_ in never]: never;
    };
    Functions: {
      create_reservation_with_slots: {
        Args: {
          p_pitch_id: string;
          p_date: string;
          p_start_time: string;
          p_slot_count: number;
          p_name: string;
          p_phone?: string | null;
          p_total_price: number;
          p_deposit?: number;
          p_note?: string | null;
        };
        Returns: string;
      };
      cancel_reservation_group: {
        Args: {
          p_group_id: string;
        };
        Returns: undefined;
      };
    };
    Enums: {
      [_ in never]: never;
    };
    CompositeTypes: {
      [_ in never]: never;
    };
  };
}
