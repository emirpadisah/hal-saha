"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { ReservationModal } from "@/components/reservation-modal";
import { Button } from "@/components/ui/button";
import { StateBlock } from "@/components/ui/state-block";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { generateSlotBlock, generateSlots, toIsoDate, todayInIstanbul } from "@/lib/slot";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import type { Facility, Pitch, ReservationGroup } from "@/types/domain";

function shiftDate(baseDate: string, days: number): string {
  const date = new Date(`${baseDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export default function DashboardPage() {
  const router = useRouter();
  const [facility, setFacility] = useState<Facility | null>(null);
  const [pitches, setPitches] = useState<Pitch[]>([]);
  const [selectedPitchId, setSelectedPitchId] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayInIstanbul());
  const [groups, setGroups] = useState<ReservationGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSlotLoading, setIsSlotLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [modalOpen, setModalOpen] = useState(false);
  const [selectedStartTime, setSelectedStartTime] = useState("");
  const [selectedReservation, setSelectedReservation] = useState<ReservationGroup | undefined>(
    undefined,
  );

  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  const loadReservations = useCallback(async () => {
    if (!selectedPitchId) return;

    setIsSlotLoading(true);
    setError(null);

    const { data, error: reservationError } = await supabase
      .from("reservation_groups")
      .select("*")
      .eq("pitch_id", selectedPitchId)
      .eq("date", selectedDate)
      .eq("status", "ACTIVE")
      .order("start_time", { ascending: true });

    setIsSlotLoading(false);

    if (reservationError) {
      setError(reservationError.message);
      return;
    }

    setGroups((data ?? []) as ReservationGroup[]);
  }, [selectedDate, selectedPitchId, supabase]);

  useEffect(() => {
    async function loadContext() {
      setIsLoading(true);
      setError(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const [{ data: facilityData, error: facilityError }, { data: pitchData, error: pitchError }] =
        await Promise.all([
          supabase.from("facilities").select("*").eq("id", user.id).maybeSingle(),
          supabase
            .from("pitches")
            .select("*")
            .eq("facility_id", user.id)
            .order("created_at", { ascending: true }),
        ]);

      if (facilityError || pitchError) {
        setError(facilityError?.message ?? pitchError?.message ?? "Veriler yüklenemedi");
        setIsLoading(false);
        return;
      }

      const pitchList = (pitchData ?? []) as Pitch[];
      if (!facilityData) {
        setFacility(null);
        setPitches([]);
        setSelectedPitchId("");
        setError("Tesis kaydı bulunamadı. Seed çalıştırın veya yeniden kayıt olun.");
        setIsLoading(false);
        return;
      }

      setFacility(facilityData as Facility);
      setPitches(pitchList);
      setSelectedPitchId((prev) => prev || pitchList[0]?.id || "");
      setIsLoading(false);
    }

    void loadContext();
  }, [router, supabase]);

  /* eslint-disable react-hooks/set-state-in-effect */
  useEffect(() => {
    void loadReservations();
  }, [loadReservations]);
  /* eslint-enable react-hooks/set-state-in-effect */

  const selectedPitch = useMemo(
    () => pitches.find((pitch) => pitch.id === selectedPitchId),
    [pitches, selectedPitchId],
  );

  const slots = useMemo(() => {
    if (!facility) return [];
    return generateSlots(facility.opening_time, facility.closing_time, facility.slot_minutes);
  }, [facility]);

  const occupiedBySlot = useMemo(() => {
    if (!facility) return new Map<string, ReservationGroup>();

    const map = new Map<string, ReservationGroup>();
    for (const reservation of groups) {
      const blockSlots = generateSlotBlock(
        reservation.start_time,
        reservation.slot_count,
        facility.slot_minutes,
      );
      for (const slot of blockSlots) {
        map.set(slot, reservation);
      }
    }

    return map;
  }, [facility, groups]);

  function openCreateModal(startTime: string) {
    setSelectedStartTime(startTime);
    setSelectedReservation(undefined);
    setModalOpen(true);
  }

  function openDetailModal(reservation: ReservationGroup) {
    setSelectedStartTime(reservation.start_time);
    setSelectedReservation(reservation);
    setModalOpen(true);
  }

  function handleModalOpenChange(nextOpen: boolean) {
    setModalOpen(nextOpen);

    if (!nextOpen) {
      setSelectedReservation(undefined);
      setSelectedStartTime("");
    }
  }

  return (
    <PageShell title="Takvim" subtitle="Slot bazlı rezervasyon yönetimi">
      <div className="space-y-3">
        <section className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
          <div className="grid grid-cols-3 gap-2">
            <Button
              variant="secondary"
              className="px-2 text-xs sm:text-sm"
              onClick={() => setSelectedDate(shiftDate(selectedDate, -1))}
            >
              Önceki
            </Button>
            <Button
              variant="secondary"
              className="px-2 text-xs sm:text-sm"
              onClick={() => setSelectedDate(todayInIstanbul())}
            >
              Bugün
            </Button>
            <Button
              variant="secondary"
              className="px-2 text-xs sm:text-sm"
              onClick={() => setSelectedDate(shiftDate(selectedDate, 1))}
            >
              Sonraki
            </Button>
          </div>

          <div className="mt-3">
            <p className="text-sm font-semibold text-[#16392C]">Tarih</p>
            <input
              type="date"
              value={selectedDate}
              onChange={(event) => setSelectedDate(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#D6DFD5] px-3 text-sm text-[#193126] outline-none focus:border-[#184E3B]"
            />
          </div>

          <div className="mt-3">
            <p className="text-sm font-semibold text-[#16392C]">Saha</p>
            <Select value={selectedPitchId} onValueChange={setSelectedPitchId}>
              <SelectTrigger>
                <SelectValue placeholder="Saha seçin" />
              </SelectTrigger>
              <SelectContent>
                {pitches.map((pitch) => (
                  <SelectItem key={pitch.id} value={pitch.id}>
                    {pitch.name}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          {selectedPitch ? (
            <p className="mt-2 text-xs text-[#5F7A6D]">
              Saatlik varsayılan fiyat: {selectedPitch.default_hourly_price} TRY
            </p>
          ) : null}
        </section>

        {error ? <StateBlock variant="error" message={error} /> : null}

        <section className="space-y-2">
          {isLoading || isSlotLoading ? (
            <StateBlock variant="loading" message="Yükleniyor..." />
          ) : null}

          {!isLoading && !facility ? (
            <StateBlock variant="empty" message="Tesis ayarları bulunamadı." />
          ) : null}

          {!isLoading && facility
            ? slots.map((slot) => {
                const reservation = occupiedBySlot.get(slot);
                const isOccupied = Boolean(reservation);

                return (
                  <button
                    key={slot}
                    type="button"
                    className={`min-h-12 w-full rounded-2xl border px-3 py-2 text-left transition ${
                      isOccupied
                        ? "border-[#F5C6A5] bg-[#FFF4EC]"
                        : "border-[#DDE7DC] bg-white hover:bg-[#F4F8F4]"
                    }`}
                    onClick={() =>
                      isOccupied && reservation
                        ? openDetailModal(reservation)
                        : openCreateModal(slot)
                    }
                  >
                    <div className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-sm font-semibold text-[#16392C]">{slot}</p>
                        <p className="text-xs text-[#5F7A6D]">
                          {isOccupied && reservation
                            ? `${reservation.name} (${reservation.slot_count} slot)`
                            : "Boş slot"}
                        </p>
                      </div>
                      <span
                        className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                          isOccupied
                            ? "bg-[#F2B381] text-[#6A2E00]"
                            : "bg-[#E8F1EA] text-[#184E3B]"
                        }`}
                      >
                        {isOccupied ? "Dolu" : "+ Ekle"}
                      </span>
                    </div>
                  </button>
                );
              })
            : null}
        </section>
      </div>

      {facility && selectedPitch && modalOpen ? (
        <ReservationModal
          open={modalOpen}
          onOpenChange={handleModalOpenChange}
          date={selectedDate}
          startTime={selectedStartTime}
          slotMinutes={facility.slot_minutes}
          hourlyPrice={selectedPitch.default_hourly_price}
          pitchId={selectedPitch.id}
          reservation={selectedReservation}
          onCompleted={loadReservations}
        />
      ) : null}
    </PageShell>
  );
}
