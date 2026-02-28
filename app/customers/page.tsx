"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { Input } from "@/components/ui/input";
import { StateBlock } from "@/components/ui/state-block";
import { formatTry } from "@/lib/currency";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import type { Pitch, ReservationGroup } from "@/types/domain";

type CustomerCard = {
  key: string;
  name: string;
  phone: string | null;
  totalReservations: number;
  activeReservations: number;
  cancelledReservations: number;
  arrivedCount: number;
  noShowCount: number;
  totalRevenue: number;
  totalDeposit: number;
  remaining: number;
  lastDate: string;
};

type ReservationWithPitch = ReservationGroup & {
  pitch_name: string;
};

function attendanceLabel(status: ReservationGroup["attendance_status"]) {
  if (status === "ARRIVED") return "Geldi";
  if (status === "NO_SHOW") return "No-show";
  return "Beklemede";
}

function customerKey(reservation: Pick<ReservationGroup, "name" | "phone">) {
  const phone = reservation.phone?.trim();
  if (phone) return `phone:${phone}`;
  return `name:${reservation.name.trim().toLowerCase()}`;
}

export default function CustomersPage() {
  const router = useRouter();
  const supabase = useMemo(() => createSupabaseBrowserClient(), []);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState("");
  const [reservations, setReservations] = useState<ReservationWithPitch[]>([]);
  const [selectedCustomerKey, setSelectedCustomerKey] = useState<string | null>(null);

  useEffect(() => {
    async function loadCustomers() {
      setIsLoading(true);
      setError(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const [pitchResult, reservationResult] = await Promise.all([
        supabase.from("pitches").select("id,name").eq("facility_id", user.id),
        supabase
          .from("reservation_groups")
          .select("*")
          .eq("facility_id", user.id)
          .order("date", { ascending: false })
          .order("start_time", { ascending: false }),
      ]);

      if (pitchResult.error || reservationResult.error) {
        setError(pitchResult.error?.message ?? reservationResult.error?.message ?? "Veriler yüklenemedi.");
        setIsLoading(false);
        return;
      }

      const pitchMap = new Map(
        ((pitchResult.data ?? []) as Array<Pick<Pitch, "id" | "name">>).map((pitch) => [
          pitch.id,
          pitch.name,
        ]),
      );

      const rows = ((reservationResult.data ?? []) as ReservationGroup[]).map((reservation) => ({
        ...reservation,
        pitch_name: pitchMap.get(reservation.pitch_id) ?? "Bilinmeyen Saha",
      }));

      setReservations(rows);
      setSelectedCustomerKey((prev) => prev ?? (rows[0] ? customerKey(rows[0]) : null));
      setIsLoading(false);
    }

    void loadCustomers();
  }, [router, supabase]);

  const cards = (() => {
    const map = new Map<string, CustomerCard>();

    for (const reservation of reservations) {
      const key = customerKey(reservation);
      const current = map.get(key);

      if (!current) {
        map.set(key, {
          key,
          name: reservation.name,
          phone: reservation.phone,
          totalReservations: 1,
          activeReservations: reservation.status === "ACTIVE" ? 1 : 0,
          cancelledReservations: reservation.status === "CANCELLED" ? 1 : 0,
          arrivedCount: reservation.attendance_status === "ARRIVED" ? 1 : 0,
          noShowCount: reservation.attendance_status === "NO_SHOW" ? 1 : 0,
          totalRevenue: reservation.total_price,
          totalDeposit: reservation.deposit,
          remaining: reservation.total_price - reservation.deposit,
          lastDate: reservation.date,
        });
        continue;
      }

      current.totalReservations += 1;
      current.activeReservations += reservation.status === "ACTIVE" ? 1 : 0;
      current.cancelledReservations += reservation.status === "CANCELLED" ? 1 : 0;
      current.arrivedCount += reservation.attendance_status === "ARRIVED" ? 1 : 0;
      current.noShowCount += reservation.attendance_status === "NO_SHOW" ? 1 : 0;
      current.totalRevenue += reservation.total_price;
      current.totalDeposit += reservation.deposit;
      current.remaining += reservation.total_price - reservation.deposit;
      if (reservation.date > current.lastDate) {
        current.lastDate = reservation.date;
      }
    }

    return Array.from(map.values()).sort((a, b) => {
      if (a.lastDate !== b.lastDate) return a.lastDate < b.lastDate ? 1 : -1;
      return b.totalReservations - a.totalReservations;
    });
  })();

  const filteredCards = (() => {
    const q = search.trim().toLowerCase();
    if (!q) return cards;

    return cards.filter((card) => {
      return card.name.toLowerCase().includes(q) || (card.phone ?? "").includes(q);
    });
  })();

  const selectedReservations = (() => {
    if (!selectedCustomerKey) return [];
    return reservations.filter((reservation) => customerKey(reservation) === selectedCustomerKey);
  })();

  return (
    <PageShell title="Müşteri Kartları" subtitle="Geçmiş rezervasyon ve no-show takibi">
      <section className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
        <label className="text-sm font-semibold text-[#16392C]" htmlFor="customerSearch">
          Müşteri Ara
        </label>
        <Input
          id="customerSearch"
          className="mt-2"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          placeholder="İsim veya telefon..."
        />
      </section>

      {error ? <StateBlock className="mt-3" variant="error" message={error} /> : null}
      {isLoading ? <StateBlock className="mt-3" variant="loading" message="Yükleniyor..." /> : null}

      <section className="mt-3 space-y-2">
        {filteredCards.map((card) => (
          <button
            key={card.key}
            type="button"
            onClick={() => setSelectedCustomerKey(card.key)}
            className={`w-full rounded-2xl border p-3 text-left shadow-sm transition ${
              selectedCustomerKey === card.key
                ? "border-[#88C0A0] bg-[#F3FAF5]"
                : "border-[#DDE7DC] bg-white hover:bg-[#F8FBF8]"
            }`}
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#16392C]">{card.name}</p>
                <p className="text-xs text-[#5A7568]">{card.phone ?? "Telefon yok"}</p>
              </div>
              <span className="rounded-lg bg-[#E8F1EA] px-2 py-1 text-xs font-semibold text-[#184E3B]">
                {card.totalReservations} rezervasyon
              </span>
            </div>

            <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#315244] sm:grid-cols-4">
              <p>Toplam: {formatTry(card.totalRevenue)}</p>
              <p>Kalan: {formatTry(card.remaining)}</p>
              <p>Geldi: {card.arrivedCount}</p>
              <p>No-show: {card.noShowCount}</p>
            </div>
          </button>
        ))}

        {filteredCards.length === 0 && !isLoading ? (
          <StateBlock variant="empty" message="Aramaya uygun müşteri bulunamadı." />
        ) : null}
      </section>

      <section className="mt-3 rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
        <h2 className="text-sm font-semibold text-[#16392C]">Seçili Müşteri Geçmişi</h2>
        <div className="mt-2 space-y-2">
          {selectedReservations.map((reservation) => (
            <article
              key={reservation.id}
              className="rounded-xl border border-[#E6EEE5] bg-[#FAFCF9] px-3 py-2"
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-sm font-semibold text-[#16392C]">
                  {reservation.date} | {reservation.start_time} | {reservation.pitch_name}
                </p>
                <span
                  className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                    reservation.status === "ACTIVE"
                      ? "bg-[#E8F1EA] text-[#184E3B]"
                      : "bg-[#FDECEA] text-[#B3261E]"
                  }`}
                >
                  {reservation.status}
                </span>
              </div>
              <div className="mt-2 grid grid-cols-2 gap-2 text-xs text-[#315244] sm:grid-cols-4">
                <p>Toplam: {formatTry(reservation.total_price)}</p>
                <p>Kapora: {formatTry(reservation.deposit)}</p>
                <p>Kalan: {formatTry(reservation.total_price - reservation.deposit)}</p>
                <p>Katılım: {attendanceLabel(reservation.attendance_status)}</p>
              </div>
            </article>
          ))}

          {selectedReservations.length === 0 && !isLoading ? (
            <StateBlock variant="empty" message="Müşteri seçerek geçmişi görüntüleyin." />
          ) : null}
        </div>
      </section>
    </PageShell>
  );
}
