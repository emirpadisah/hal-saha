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
import { addMinutesToTime } from "@/lib/slot";

interface ReservationModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  date: string;
  startTime: string;
  slotMinutes: number;
  hourlyPrice: number;
  pitchId: string;
  reservation?: {
    id: string;
    name: string;
    phone: string | null;
    total_price: number;
    deposit: number;
    note: string | null;
    start_time: string;
    slot_count: number;
    status: "ACTIVE" | "CANCELLED";
  };
  onCompleted: () => Promise<void>;
}

const slotCountOptions = ["1", "2", "3", "4", "5", "6"];
const hhmmRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

export function ReservationModal({
  open,
  onOpenChange,
  date,
  startTime,
  slotMinutes,
  hourlyPrice,
  pitchId,
  reservation,
  onCompleted,
}: ReservationModalProps) {
  const isViewMode = Boolean(reservation);
  const [slotCount, setSlotCount] = useState("1");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [totalPrice, setTotalPrice] = useState("");
  const [deposit, setDeposit] = useState("0");
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState(false);
  const [totalTouched, setTotalTouched] = useState(false);
  const sourceStartTime = reservation ? reservation.start_time : startTime;

  const computedDefaultTotal = useMemo(() => {
    const count = Number(slotCount);
    const durationHours = (count * slotMinutes) / 60;
    return Math.round(durationHours * hourlyPrice);
  }, [hourlyPrice, slotCount, slotMinutes]);

  useEffect(() => {
    if (!open) return;

    if (reservation) {
      setSlotCount(String(reservation.slot_count));
      setName(reservation.name);
      setPhone(reservation.phone ?? "");
      setTotalPrice(String(reservation.total_price));
      setDeposit(String(reservation.deposit));
      setNote(reservation.note ?? "");
      setTotalTouched(true);
      setError(null);
      return;
    }

    setSlotCount("1");
    setName("");
    setPhone("");
    setTotalPrice(String(Math.round((slotMinutes / 60) * hourlyPrice)));
    setDeposit("0");
    setNote("");
    setTotalTouched(false);
    setError(null);
  }, [hourlyPrice, open, reservation, slotMinutes]);

  useEffect(() => {
    if (reservation || totalTouched) return;
    setTotalPrice(String(computedDefaultTotal));
  }, [computedDefaultTotal, reservation, totalTouched]);

  const blockEndTime = useMemo(() => {
    if (!hhmmRegex.test(sourceStartTime)) {
      return "";
    }

    const count = reservation ? reservation.slot_count : Number(slotCount);
    return addMinutesToTime(sourceStartTime, count * slotMinutes);
  }, [reservation, slotCount, slotMinutes, sourceStartTime]);

  async function handleCreate() {
    if (!hhmmRegex.test(sourceStartTime)) {
      setError("Geçersiz başlangıç saati.");
      return;
    }

    setIsSaving(true);
    setError(null);

    try {
      const result = await postJson<{ groupId: string | null }>(
        "/api/reservations/create",
        {
          pitchId,
          date,
          startTime: sourceStartTime,
          slotCount: Number(slotCount),
          name,
          phone,
          totalPrice: normalizeMoney(totalPrice),
          deposit: normalizeMoney(deposit),
          note,
        },
      );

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

  async function handleCancelReservation() {
    if (!reservation) return;

    setIsSaving(true);
    setError(null);

    try {
      const result = await postJson<Record<string, never>>(
        "/api/reservations/cancel",
        { groupId: reservation.id },
      );

      if (!result.ok) {
        setError(result.error.message ?? "Rezervasyon iptal edilemedi.");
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

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{reservation ? "Rezervasyon Detayı" : "Rezervasyon Ekle"}</DialogTitle>
          <DialogDescription>
            {date} | {sourceStartTime || "--:--"} - {blockEndTime || "--:--"}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          {!isViewMode ? (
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
          ) : null}

          <div>
            <Label htmlFor="name">Müşteri Adı</Label>
            <Input
              id="name"
              value={name}
              onChange={(event) => setName(event.target.value)}
              disabled={isViewMode}
              placeholder="Ad Soyad"
            />
          </div>

          <div>
            <Label htmlFor="phone">Telefon (Opsiyonel)</Label>
            <Input
              id="phone"
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              disabled={isViewMode}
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
                disabled={isViewMode}
              />
              {!isViewMode ? (
                <p className="mt-1 text-xs text-[#5F7A6D]">Önerilen: {formatTry(computedDefaultTotal)}</p>
              ) : null}
            </div>
            <div>
              <Label htmlFor="deposit">Kapora</Label>
              <Input
                id="deposit"
                type="number"
                min={0}
                value={deposit}
                onChange={(event) => setDeposit(event.target.value)}
                disabled={isViewMode}
              />
            </div>
          </div>

          <div>
            <Label htmlFor="note">Not</Label>
            <Textarea
              id="note"
              value={note}
              onChange={(event) => setNote(event.target.value)}
              disabled={isViewMode}
              placeholder="Opsiyonel not"
            />
          </div>

          {error ? <p className="text-sm font-medium text-[#B3261E]">{error}</p> : null}

          <div className="grid grid-cols-1 gap-2 pt-1 sm:grid-cols-2">
            {!isViewMode ? (
              <Button
                onClick={handleCreate}
                disabled={isSaving || !name.trim()}
                className="min-h-12"
              >
                {isSaving ? "Kaydediliyor..." : "Kaydet"}
              </Button>
            ) : (
              <Button
                variant="danger"
                onClick={handleCancelReservation}
                disabled={isSaving || reservation?.status === "CANCELLED"}
                className="min-h-12"
              >
                {isSaving ? "İşleniyor..." : "İptal Et"}
              </Button>
            )}
            <Button
              variant="secondary"
              onClick={() => onOpenChange(false)}
              disabled={isSaving}
              className="min-h-12"
            >
              Kapat
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
