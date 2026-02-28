export type ReservationStatus = "ACTIVE" | "CANCELLED";

export interface Facility {
  id: string;
  name: string;
  opening_time: string;
  closing_time: string;
  slot_minutes: number;
  created_at: string;
}

export interface Pitch {
  id: string;
  facility_id: string;
  name: string;
  default_hourly_price: number;
  created_at: string;
}

export interface ReservationGroup {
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
  status: ReservationStatus;
  created_at: string;
}

export interface ReservationSlot {
  id: string;
  facility_id: string;
  pitch_id: string;
  date: string;
  slot_start_time: string;
  group_id: string;
  status: ReservationStatus;
  created_at: string;
}

export interface CashSummary {
  totalReservations: number;
  totalRevenue: number;
  totalDeposit: number;
  remaining: number;
}

export interface ReportRow {
  id: string;
  date: string;
  pitch_name: string;
  start_time: string;
  slot_count: number;
  name: string;
  phone: string | null;
  total_price: number;
  deposit: number;
  remaining: number;
  status: ReservationStatus;
}
