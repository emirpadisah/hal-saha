"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { StateBlock } from "@/components/ui/state-block";
import { formatTry } from "@/lib/currency";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { todayInIstanbul } from "@/lib/slot";
import type { CashSummary, ReservationGroup } from "@/types/domain";

export default function CashPage() {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(todayInIstanbul());
  const [reservations, setReservations] = useState<ReservationGroup[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  useEffect(() => {
    async function loadCash() {
      setIsLoading(true);
      setError(null);

      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        router.replace("/login");
        return;
      }

      const { data, error: queryError } = await supabase
        .from("reservation_groups")
        .select("*")
        .eq("facility_id", user.id)
        .eq("date", selectedDate)
        .order("created_at", { ascending: false });

      if (queryError) {
        setError(queryError.message);
      } else {
        setReservations((data ?? []) as ReservationGroup[]);
      }

      setIsLoading(false);
    }

    void loadCash();
  }, [router, selectedDate, supabase]);

  const summary: CashSummary = useMemo(() => {
    const active = reservations.filter((reservation) => reservation.status === "ACTIVE");

    const totalRevenue = active.reduce((sum, reservation) => sum + reservation.total_price, 0);
    const totalDeposit = active.reduce((sum, reservation) => sum + reservation.deposit, 0);

    return {
      totalReservations: active.length,
      totalRevenue,
      totalDeposit,
      remaining: totalRevenue - totalDeposit,
    };
  }, [reservations]);

  const cancelledCount = useMemo(
    () => reservations.filter((reservation) => reservation.status === "CANCELLED").length,
    [reservations],
  );

  return (
    <PageShell title="Günlük Kasa" subtitle="ACTIVE rezervasyonlara göre hesaplanır">
      <section className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
        <p className="text-sm font-semibold text-[#16392C]">Tarih</p>
        <input
          type="date"
          value={selectedDate}
          onChange={(event) => setSelectedDate(event.target.value)}
          className="mt-1 h-11 w-full rounded-xl border border-[#D6DFD5] px-3 text-sm text-[#193126] outline-none focus:border-[#184E3B]"
        />
      </section>

      <section className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
        <Card>
          <CardTitle>Toplam Rezervasyon</CardTitle>
          <CardValue>{summary.totalReservations}</CardValue>
        </Card>
        <Card>
          <CardTitle>İptal Sayısı</CardTitle>
          <CardValue>{cancelledCount}</CardValue>
        </Card>
        <Card>
          <CardTitle>Toplam Ciro</CardTitle>
          <CardValue>{formatTry(summary.totalRevenue)}</CardValue>
        </Card>
        <Card>
          <CardTitle>Toplam Kapora</CardTitle>
          <CardValue>{formatTry(summary.totalDeposit)}</CardValue>
        </Card>
        <Card className="sm:col-span-2">
          <CardTitle>Kalan Tahsilat</CardTitle>
          <CardValue>{formatTry(summary.remaining)}</CardValue>
        </Card>
      </section>

      {isLoading ? <StateBlock className="mt-3" variant="loading" message="Yükleniyor..." /> : null}
      {error ? <StateBlock className="mt-3" variant="error" message={error} /> : null}
    </PageShell>
  );
}
