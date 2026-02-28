"use client";

import { useEffect, useMemo, useState } from "react";

import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { formatTry, normalizeMoney } from "@/lib/currency";
import { postJson } from "@/lib/http";
import { calculateDynamicReservationTotal } from "@/lib/pricing";
import { addMinutesToTime } from "@/lib/slot";
import type { AttendanceStatus, PitchPriceRule } from "@/types/domain";

interface ReservationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  startTime: string;
  slotMinutes: number;
  hourlyPrice: number;
  pitchId: string;
  priceRules: PitchPriceRule[];
  reservation?: {
    id: string;
    name: string;
    phone: string | null;
    total_price: number;
    deposit: number;
    note: string | null;
    start_time: string;
    slot_count: number;
    attendance_status: AttendanceStatus;
    status: "ACTIVE" | "CANCELLED";
  };
  onCompleted: () => Promise<void>;
}

const slotCountOptions = ["1", "2", "3", "4", "5", "6"];
const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

function attendanceBadge(status: AttendanceStatus) {
  if (status === "ARRIVED") {
    return { label: "Geldi", className: "bg-[#E8F1EA] text-[#184E3B]" };
  }

  if (status === "NO_SHOW") {
    return { label: "No-show", className: "bg-[#FDECEA] text-[#B3261E]" };
  }

  return { label: "Beklemede", className: "bg-[#F2F6F2] text-[#315244]" };
}

export function ReservationModal({
  open,
  onOpenChange,
  date,
  startTime,
  slotMinutes,
  hourlyPrice,
  pitchId,
  priceRules,
  reservation,
  onCompleted,
}: ReservationModalProps) {
  const isExistingReservation = Boolean(reservation);
  const [slotCount, setSlotCount] = useState("1");
  const [startTimeInput, setStartTimeInput] = useState(startTime || "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [totalPrice, setTotalPrice] = useState("");
  const [deposit, setDeposit] = useState("0");
  const [note, setNote] = useState("");
  const [attendanceStatus, setAttendanceStatus] = useState<AttendanceStatus>("PENDING");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [isCancelling, setIsCancelling] = useState(false);
  const [isAttendanceSaving, setIsAttendanceSaving] = useState(false);
  const [totalTouched, setTotalTouched] = useState(false);

  const sourceStartTime = startTimeInput;

  const computedDefaultTotal = useMemo(() => {
    const count = Number(slotCount);
    const fallback = Math.round((count * slotMinutes * hourlyPrice) / 60);

    if (!hhmmRegex.test(sourceStartTime)) {
      return fallback;
    }

    return calculateDynamicReservationTotal({
      dateIso: date,
      startTime: sourceStartTime,
      slotCount: count,
      slotMinutes,
      fallbackHourlyPrice: hourlyPrice,
      rules: priceRules,
    });
  }, [date, hourlyPrice, priceRules, slotCount, slotMinutes, sourceStartTime]);

  useEffect(() => {
    if (!open) return;

    if (reservation) {
      setSlotCount(String(reservation.slot_count));
      setStartTimeInput(reservation.start_time);
      setName(reservation.name);
      setPhone(reservation.phone ?? "");
      setTotalPrice(String(reservation.total_price));
      setDeposit(String(reservation.deposit));
      setNote(reservation.note ?? "");
      setAttendanceStatus(reservation.attendance_status);
      setTotalTouched(true);
      setError(null);
      return;
    }

    setSlotCount("1");
    setStartTimeInput(startTime || "");
    setName("");
    setPhone("");
    setTotalPrice(String(Math.round((slotMinutes / 60) * hourlyPrice)));
    setDeposit("0");
    setNote("");
    setAttendanceStatus("PENDING");
    setTotalTouched(false);
    setError(null);
  }, [hourlyPrice, open, reservation, slotMinutes, startTime]);

  useEffect(() => {
    if (reservation || totalTouched) return;
    setTotalPrice(String(computedDefaultTotal));
  }, [computedDefaultTotal, reservation, totalTouched]);

  const blockEndTime = useMemo(() => {
    if (!hhmmRegex.test(sourceStartTime)) {
      return "";
    }

    const count = Number(slotCount);
    return addMinutesToTime(sourceStartTime, count * slotMinutes);
  }, [slotCount, slotMinutes, sourceStartTime]);

  async function handleCreate() {
    if (!hhmmRegex.test(sourceStartTime)) {
      setError("Geçersiz başlangıç saati.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const result = await postJson<{ groupId: string | null }>("/api/reservations/create", {
        pitchId,
        date,
        startTime: sourceStartTime,
        slotCount: Number(slotCount),
        name,
        phone,
        totalPrice: normalizeMoney(totalPrice),
        deposit: normalizeMoney(deposit),
        note,
      });

      if (!result.ok) {
        if (result.error.code === "SLOT_CONFLICT") {
          setError("Seçilen saat aralığı dolu.");
        } else if (result.error.code === "OUT_OF_HOURS") {
          setError("Saat aralığı tesis çalışma saatleri dışında.");
        } else if (result.error.code === "INVALID_SLOT_ALIGNMENT") {
          setError("Başlangıç saati slot yapısına uygun değil.");
        } else {
          setError(result.error.message ?? "Rezervasyon kaydedilemedi.");
        }
        return;
      }

      await onCompleted();
      onOpenChange(false);
    } catch {
      setError("Beklenmeyen bir hata oluştu.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleUpdate() {
    if (!reservation) return;

    if (!hhmmRegex.test(sourceStartTime)) {
      setError("Geçersiz başlangıç saati.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const result = await postJson<Record<string, never>>("/api/reservations/update", {
        groupId: reservation.id,
        pitchId,
        date,
        startTime: sourceStartTime,
        slotCount: Number(slotCount),
        name,
        phone,
        totalPrice: normalizeMoney(totalPrice),
        deposit: normalizeMoney(deposit),
        note,
      });

      if (!result.ok) {
        if (result.error.code === "SLOT_CONFLICT") {
          setError("Seçilen saat aralığı dolu.");
        } else if (result.error.code === "OUT_OF_HOURS") {
          setError("Saat aralığı tesis çalışma saatleri dışında.");
        } else if (result.error.code === "INVALID_SLOT_ALIGNMENT") {
          setError("Başlangıç saati slot yapısına uygun değil.");
        } else {
          setError(result.error.message ?? "Rezervasyon güncellenemedi.");
        }
        return;
      }

      await onCompleted();
      onOpenChange(false);
    } catch {
      setError("Beklenmeyen bir hata oluştu.");
    } finally {
      setIsSaving(false);
    }
  }

  async function handleMarkAttendance(nextStatus: AttendanceStatus) {
    if (!reservation) return;

    setIsAttendanceSaving(true);
    setError(null);

    try {
      const result = await postJson<Record<string, never>>("/api/reservations/attendance", {
        groupId: reservation.id,
        attendanceStatus: nextStatus,
      });

      if (!result.ok) {
        setError(result.error.message ?? "Katılım durumu güncellenemedi.");
        return;
      }

      setAttendanceStatus(nextStatus);
      await onCompleted();
    } catch {
      setError("Katılım güncellenirken beklenmeyen bir hata oluştu.");
    } finally {
      setIsAttendanceSaving(false);
    }
  }

  async function handleCancelReservation() {
    if (!reservation) return;

    setIsCancelling(true);
    setError(null);

    try {
      const result = await postJson<Record<string, never>>("/api/reservations/cancel", {
        groupId: reservation.id,
      });

      if (!result.ok) {
        setError(result.error.message ?? "Rezervasyon iptal edilemedi.");
        return;
      }

      await onCompleted();
      onOpenChange(false);
    } catch {
      setError("Beklenmeyen bir hata oluştu.");
    } finally {
      setIsCancelling(false);
    }
  }

  const isBusy = isSaving || isCancelling || isAttendanceSaving;
  const attendance = attendanceBadge(attendanceStatus);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{isExistingReservation ? "Rezervasyon Düzenle" : "Rezervasyon Ekle"}</DialogTitle>
          <DialogDescription>
            {date} | {sourceStartTime || "--:--"} - {blockEndTime || "--:--"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <Label htmlFor="startTime">Başlangıç Saati</Label>
              <Input
                id="startTime"
                type="time"
                value={sourceStartTime}
                onChange={(event) => setStartTimeInput(event.target.value)}
                disabled={isBusy}
              />
            </div>
            <div>
              <Label htmlFor="slotCount">Kaç Slot</Label>
              <Select value={slotCount} onValueChange={setSlotCount}>
                <SelectTrigger id="slotCount">
                  <SelectValue placeholder="Slot sayısı" />
                </SelectTrigger>
                <SelectContent>
                  {slotCountOptions.map((value) => (
                    <SelectItem key={value} value={value}>
                      {value}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          <div>
            <Label htmlFor="name">Müşteri Adı</Label>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isBusy}
              placeholder="Ad Soyad"
            />
          </div>

          <div>
            <Label htmlFor="phone">Telefon (Opsiyonel)</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              disabled={isBusy}
              placeholder="05xx xxx xx xx"
            />
          </div>

          <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
            <div>
              <Label htmlFor="totalPrice">Toplam Tutar</Label>
              <Input
                id="totalPrice"
                type="number"
                min={0}
                value={totalPrice}
                onChange={(event) => {
                  setTotalTouched(true);
                  setTotalPrice(event.target.value);
                }}
                disabled={isBusy}
              />
              <p className="mt-1 text-xs text-[#5F7A6D]">Dinamik öneri: {formatTry(computedDefaultTotal)}</p>
            </div>
            <div>
              <Label htmlFor="deposit">Kapora</Label>
              <Input
                id="deposit"
                type="number"
                min={0}
                value={deposit}
                onChange={(event) => setDeposit(event.target.value)}
                disabled={isBusy}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="note">Not</Label>
            <Textarea
              id="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={isBusy}
              placeholder="Opsiyonel not"
            />
          </div>

          {isExistingReservation ? (
            <div className="rounded-xl border border-[#E5ECE5] bg-[#FAFCF9] p-3">
              <div className="mb-2 flex items-center justify-between gap-2">
                <Label>Katılım Durumu</Label>
                <span className={`rounded-lg px-2 py-1 text-xs font-semibold ${attendance.className}`}>
                  {attendance.label}
                </span>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant={attendanceStatus === "ARRIVED" ? "primary" : "secondary"}
                  className="min-h-10 text-xs"
                  disabled={isBusy}
                  onClick={() => void handleMarkAttendance("ARRIVED")}
                >
                  Geldi
                </Button>
                <Button
                  variant={attendanceStatus === "NO_SHOW" ? "danger" : "secondary"}
                  className="min-h-10 text-xs"
                  disabled={isBusy}
                  onClick={() => void handleMarkAttendance("NO_SHOW")}
                >
                  No-show
                </Button>
                <Button
                  variant={attendanceStatus === "PENDING" ? "primary" : "secondary"}
                  className="min-h-10 text-xs"
                  disabled={isBusy}
                  onClick={() => void handleMarkAttendance("PENDING")}
                >
                  Beklemede
                </Button>
              </div>
            </div>
          ) : null}

          {error ? <p className="text-sm font-medium text-[#B3261E]">{error}</p> : null}

          {!isExistingReservation ? (
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
              <Button onClick={handleCreate} disabled={isBusy || !name.trim()} className="min-h-12">
                {isSaving ? "Kaydediliyor..." : "Kaydet"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => onOpenChange(false)}
                disabled={isBusy}
                className="min-h-12"
              >
                Kapat
              </Button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-3">
              <Button onClick={handleUpdate} disabled={isBusy || !name.trim()} className="min-h-12">
                {isSaving ? "Güncelleniyor..." : "Güncelle"}
              </Button>
              <Button
                variant="danger"
                onClick={handleCancelReservation}
                disabled={isBusy || reservation?.status === "CANCELLED"}
                className="min-h-12"
              >
                {isCancelling ? "İşleniyor..." : "İptal Et"}
              </Button>
              <Button
                variant="secondary"
                onClick={() => onOpenChange(false)}
                disabled={isBusy}
                className="min-h-12"
              >
                Kapat
              </Button>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
