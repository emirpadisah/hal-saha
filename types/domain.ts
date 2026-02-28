export type ReservationStatus = "ACTIVE" | "CANCELLED";
export type AttendanceStatus = "PENDING" | "ARRIVED" | "NO_SHOW";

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
  attendance_status: AttendanceStatus;
  checked_in_at: string | null;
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
  totalExpenses: number;
  netCash: number;
}

export interface CashExpense {
  id: string;
  facility_id: string;
  date: string;
  category: string;
  amount: number;
  note: string | null;
  created_at: string;
}

export interface PitchPriceRule {
  id: string;
  facility_id: string;
  pitch_id: string;
  day_of_week: number;
  start_time: string;
  end_time: string;
  hourly_price: number;
  created_at: string;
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
  attendance_status: AttendanceStatus;
  status: ReservationStatus;
}
