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
import type { Facility, Pitch, PitchPriceRule, ReservationGroup } from "@/types/domain";

function shiftDate(baseDate: string, days: number): string {
  const date = new Date(`${baseDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

function attendanceBadge(attendance: ReservationGroup["attendance_status"]) {
  if (attendance === "ARRIVED") {
    return {
      label: "Geldi",
      className: "bg-[#E8F1EA] text-[#184E3B]",
    };
  }

  if (attendance === "NO_SHOW") {
    return {
      label: "No-show",
      className: "bg-[#FDECEA] text-[#B3261E]",
    };
  }

  return {
    label: "Beklemede",
    className: "bg-[#F2F6F2] text-[#315244]",
  };
}

export default function DashboardPage() {
  const router = useRouter();
  const [facility, setFacility] = useState<Facility | null>(null);
  const [pitches, setPitches] = useState<Pitch[]>([]);
  const [priceRules, setPriceRules] = useState<PitchPriceRule[]>([]);
  const [selectedPitchId, setSelectedPitchId] = useState("");
  const [selectedDate, setSelectedDate] = useState(todayInIstanbul());
  const [groups, setGroups] = useState<ReservationGroup[]>([]);
  const [activeSlotsAcrossFacility, setActiveSlotsAcrossFacility] = useState<
    Array<{ pitch_id: string; slot_start_time: string }>
  >([]);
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
    if (!facility) return;

    setIsSlotLoading(true);
    setError(null);

    const groupsPromise = selectedPitchId
      ? supabase
          .from("reservation_groups")
          .select("*")
          .eq("pitch_id", selectedPitchId)
          .eq("date", selectedDate)
          .eq("status", "ACTIVE")
          .order("start_time", { ascending: true })
      : Promise.resolve({ data: [], error: null });

    const [groupsResult, slotsResult] = await Promise.all([
      groupsPromise,
      supabase
        .from("reservation_slots")
        .select("pitch_id,slot_start_time")
        .eq("facility_id", facility.id)
        .eq("date", selectedDate)
        .eq("status", "ACTIVE"),
    ]);

    setIsSlotLoading(false);

    if (groupsResult.error || slotsResult.error) {
      setError(groupsResult.error?.message ?? slotsResult.error?.message ?? "Veriler yüklenemedi");
      return;
    }

    setGroups((groupsResult.data ?? []) as ReservationGroup[]);
    setActiveSlotsAcrossFacility(
      (slotsResult.data ?? []) as Array<{ pitch_id: string; slot_start_time: string }>,
    );
  }, [facility, selectedDate, selectedPitchId, supabase]);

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

      const [facilityResult, pitchesResult, rulesResult] = await Promise.all([
        supabase.from("facilities").select("*").eq("id", user.id).maybeSingle(),
        supabase
          .from("pitches")
          .select("*")
          .eq("facility_id", user.id)
          .order("created_at", { ascending: true }),
        supabase
          .from("pitch_price_rules")
          .select("*")
          .eq("facility_id", user.id)
          .order("created_at", { ascending: false }),
      ]);

      if (facilityResult.error || pitchesResult.error || rulesResult.error) {
        setError(
          facilityResult.error?.message ??
            pitchesResult.error?.message ??
            rulesResult.error?.message ??
            "Veriler yüklenemedi",
        );
        setIsLoading(false);
        return;
      }

      const pitchList = (pitchesResult.data ?? []) as Pitch[];
      if (!facilityResult.data) {
        setFacility(null);
        setPitches([]);
        setPriceRules([]);
        setSelectedPitchId("");
        setError("Tesis kaydı bulunamadı. Seed çalıştırın veya yeniden kayıt olun.");
        setIsLoading(false);
        return;
      }

      setFacility(facilityResult.data as Facility);
      setPitches(pitchList);
      setPriceRules((rulesResult.data ?? []) as PitchPriceRule[]);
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

  const occupancyMetrics = useMemo(() => {
    const pitchTotalSlots = slots.length;
    const pitchOccupiedSlots = occupiedBySlot.size;
    const pitchOccupancyPercent =
      pitchTotalSlots === 0 ? 0 : Math.round((pitchOccupiedSlots / pitchTotalSlots) * 100);

    const facilityTotalSlots = slots.length * Math.max(pitches.length, 1);
    const facilityOccupiedSlots = activeSlotsAcrossFacility.length;
    const facilityOccupancyPercent =
      facilityTotalSlots === 0 ? 0 : Math.round((facilityOccupiedSlots / facilityTotalSlots) * 100);

    return {
      pitchTotalSlots,
      pitchOccupiedSlots,
      pitchOccupancyPercent,
      facilityTotalSlots,
      facilityOccupiedSlots,
      facilityOccupancyPercent,
    };
  }, [activeSlotsAcrossFacility.length, occupiedBySlot.size, pitches.length, slots.length]);

  const slotHeatmap = useMemo(() => {
    const counts = new Map<string, number>();
    for (const slot of slots) {
      counts.set(slot, 0);
    }

    for (const active of activeSlotsAcrossFacility) {
      counts.set(active.slot_start_time, (counts.get(active.slot_start_time) ?? 0) + 1);
    }

    return slots.map((slot) => {
      const count = counts.get(slot) ?? 0;
      const density = pitches.length === 0 ? 0 : count / pitches.length;

      let className = "border-[#E1E9E0] bg-white text-[#4B675A]";
      if (density > 0.66) {
        className = "border-[#88C0A0] bg-[#1E5A34] text-white";
      } else if (density > 0.33) {
        className = "border-[#A4CFB5] bg-[#DDEFE3] text-[#184E3B]";
      } else if (density > 0) {
        className = "border-[#C9E2D2] bg-[#EEF7F1] text-[#205A3F]";
      }

      return {
        slot,
        count,
        className,
      };
    });
  }, [activeSlotsAcrossFacility, pitches.length, slots]);

  const selectedPitchRules = useMemo(
    () => priceRules.filter((rule) => rule.pitch_id === selectedPitchId),
    [priceRules, selectedPitchId],
  );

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
            <div className="mt-2 text-xs text-[#5F7A6D]">
              <p>Saatlik varsayılan fiyat: {selectedPitch.default_hourly_price} TRY</p>
              <p>Aktif saat bazlı kural: {selectedPitchRules.length}</p>
            </div>
          ) : null}
        </section>

        {error ? <StateBlock variant="error" message={error} /> : null}

        <section className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <article className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#16392C]">Seçili Saha Doluluk</p>
              <span className="rounded-lg bg-[#E8F1EA] px-2 py-1 text-xs font-semibold text-[#184E3B]">
                %{occupancyMetrics.pitchOccupancyPercent}
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-[#EAF0EA]">
              <div
                className="h-2 rounded-full bg-[#2F7A51] transition-all"
                style={{ width: `${occupancyMetrics.pitchOccupancyPercent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#5A7568]">
              {occupancyMetrics.pitchOccupiedSlots}/{occupancyMetrics.pitchTotalSlots} slot dolu
            </p>
          </article>

          <article className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
            <div className="flex items-center justify-between gap-2">
              <p className="text-sm font-semibold text-[#16392C]">Tesis Genel Doluluk</p>
              <span className="rounded-lg bg-[#EEF7F1] px-2 py-1 text-xs font-semibold text-[#184E3B]">
                %{occupancyMetrics.facilityOccupancyPercent}
              </span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-[#EAF0EA]">
              <div
                className="h-2 rounded-full bg-[#2F7A51] transition-all"
                style={{ width: `${occupancyMetrics.facilityOccupancyPercent}%` }}
              />
            </div>
            <p className="mt-2 text-xs text-[#5A7568]">
              {occupancyMetrics.facilityOccupiedSlots}/{occupancyMetrics.facilityTotalSlots} slot dolu
            </p>
          </article>
        </section>

        <section className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
          <h2 className="text-sm font-semibold text-[#16392C]">Saatlik Yoğunluk Haritası (Tüm Sahalar)</h2>
          <p className="mt-1 text-xs text-[#5A7568]">Her kutu o saatte kaç saha dolu olduğunu gösterir.</p>

          <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-6">
            {slotHeatmap.map((cell) => (
              <div
                key={cell.slot}
                className={`rounded-xl border px-2 py-2 text-center text-xs font-semibold ${cell.className}`}
              >
                <p>{cell.slot}</p>
                <p className="mt-1 text-[11px] font-medium opacity-90">{cell.count} saha</p>
              </div>
            ))}
          </div>
        </section>

        <section className="space-y-2">
          {isLoading || isSlotLoading ? <StateBlock variant="loading" message="Yükleniyor..." /> : null}

          {!isLoading && !facility ? (
            <StateBlock variant="empty" message="Tesis ayarları bulunamadı." />
          ) : null}

          {!isLoading && facility
            ? slots.map((slot) => {
                const reservation = occupiedBySlot.get(slot);
                const isOccupied = Boolean(reservation);
                const attendance = reservation ? attendanceBadge(reservation.attendance_status) : null;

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
                      isOccupied && reservation ? openDetailModal(reservation) : openCreateModal(slot)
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
                      <div className="flex items-center gap-2">
                        {attendance ? (
                          <span className={`rounded-lg px-2 py-1 text-[11px] font-semibold ${attendance.className}`}>
                            {attendance.label}
                          </span>
                        ) : null}
                        <span
                          className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                            isOccupied ? "bg-[#F2B381] text-[#6A2E00]" : "bg-[#E8F1EA] text-[#184E3B]"
                          }`}
                        >
                          {isOccupied ? "Dolu" : "+ Ekle"}
                        </span>
                      </div>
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
          priceRules={selectedPitchRules}
          reservation={selectedReservation}
          onCompleted={loadReservations}
        />
      ) : null}
    </PageShell>
  );
}
