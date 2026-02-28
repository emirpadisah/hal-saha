"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { Button } from "@/components/ui/button";
import { StateBlock } from "@/components/ui/state-block";
import { buildCsv } from "@/lib/csv";
import { formatTry } from "@/lib/currency";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { toIsoDate, todayInIstanbul } from "@/lib/slot";
import { reportRangeSchema } from "@/lib/validations";
import type { Pitch, ReportRow, ReservationGroup } from "@/types/domain";

function shiftDate(baseDate: string, days: number): string {
  const date = new Date(`${baseDate}T00:00:00`);
  date.setDate(date.getDate() + days);
  return toIsoDate(date);
}

export default function ReportsPage() {
  const router = useRouter();
  const [startDate, setStartDate] = useState(shiftDate(todayInIstanbul(), -6));
  const [endDate, setEndDate] = useState(todayInIstanbul());
  const [rows, setRows] = useState<ReportRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

  async function loadReport() {
    setError(null);

    const parsed = reportRangeSchema.safeParse({ startDate, endDate });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Tarih aralığı geçersiz");
      return;
    }

    setIsLoading(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();

    if (!user) {
      router.replace("/login");
      return;
    }

    const [{ data: pitchData, error: pitchError }, { data: groupData, error: groupError }] =
      await Promise.all([
        supabase.from("pitches").select("id,name").eq("facility_id", user.id),
        supabase
          .from("reservation_groups")
          .select("*")
          .eq("facility_id", user.id)
          .gte("date", startDate)
          .lte("date", endDate)
          .order("date", { ascending: true })
          .order("start_time", { ascending: true }),
      ]);

    if (pitchError || groupError) {
      setError(pitchError?.message ?? groupError?.message ?? "Rapor verisi yüklenemedi");
      setIsLoading(false);
      return;
    }

    const pitchMap = new Map((pitchData ?? []).map((pitch: Pick<Pitch, "id" | "name">) => [pitch.id, pitch.name]));

    const reportRows = ((groupData ?? []) as ReservationGroup[]).map((group) => ({
      id: group.id,
      date: group.date,
      pitch_name: pitchMap.get(group.pitch_id) ?? "Bilinmeyen Saha",
      start_time: group.start_time,
      slot_count: group.slot_count,
      name: group.name,
      phone: group.phone,
      total_price: group.total_price,
      deposit: group.deposit,
      remaining: group.total_price - group.deposit,
      attendance_status: group.attendance_status,
      status: group.status,
    } satisfies ReportRow));

    setRows(reportRows);
    setIsLoading(false);
  }

  useEffect(() => {
    void loadReport();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function exportCsv() {
    const csv = buildCsv(rows, [
      { key: "date", label: "Tarih" },
      { key: "pitch_name", label: "Saha" },
      { key: "start_time", label: "Baslangic" },
      { key: "slot_count", label: "Slot" },
      { key: "name", label: "Musteri" },
      { key: "phone", label: "Telefon" },
      { key: "total_price", label: "Toplam" },
      { key: "deposit", label: "Kapora" },
      { key: "remaining", label: "Kalan" },
      { key: "attendance_status", label: "Katılım" },
      { key: "status", label: "Durum" },
    ]);

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.setAttribute("download", `rapor_${startDate}_${endDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }

  return (
    <PageShell title="Rapor" subtitle="Tarih aralığına göre rezervasyon raporu">
      <section className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm">
        <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
          <div>
            <p className="text-sm font-semibold text-[#16392C]">Başlangıç</p>
            <input
              type="date"
              value={startDate}
              onChange={(event) => setStartDate(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#D6DFD5] px-3 text-sm text-[#193126] outline-none focus:border-[#184E3B]"
            />
          </div>
          <div>
            <p className="text-sm font-semibold text-[#16392C]">Bitiş</p>
            <input
              type="date"
              value={endDate}
              onChange={(event) => setEndDate(event.target.value)}
              className="mt-1 h-11 w-full rounded-xl border border-[#D6DFD5] px-3 text-sm text-[#193126] outline-none focus:border-[#184E3B]"
            />
          </div>
        </div>

        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
          <Button variant="secondary" onClick={() => void loadReport()}>
            Filtrele
          </Button>
          <Button onClick={exportCsv} disabled={rows.length === 0}>
            CSV İndir
          </Button>
        </div>
      </section>

      {error ? <StateBlock className="mt-3" variant="error" message={error} /> : null}
      {isLoading ? (
        <StateBlock className="mt-3" variant="loading" message="Yükleniyor..." />
      ) : null}

      <section className="mt-3 space-y-2 md:hidden">
        {rows.map((row) => (
          <article
            key={row.id}
            className="rounded-2xl border border-[#DDE7DC] bg-white p-3 shadow-sm"
          >
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-sm font-semibold text-[#16392C]">{row.name}</p>
                <p className="text-xs text-[#5A7568]">
                  {row.date} | {row.start_time} | {row.pitch_name}
                </p>
              </div>
              <span
                className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                  row.status === "ACTIVE"
                    ? "bg-[#E8F1EA] text-[#184E3B]"
                    : "bg-[#FDECEA] text-[#B3261E]"
                }`}
              >
                {row.status}
              </span>
            </div>
            <div className="mt-2 grid grid-cols-2 gap-2 text-sm text-[#1F3A2E]">
              <p>Slot: {row.slot_count}</p>
              <p>Telefon: {row.phone ?? "-"}</p>
              <p>Toplam: {formatTry(row.total_price)}</p>
              <p>Kapora: {formatTry(row.deposit)}</p>
              <p>Katılım: {row.attendance_status}</p>
              <p className="col-span-2 font-semibold">Kalan: {formatTry(row.remaining)}</p>
            </div>
          </article>
        ))}
        {rows.length === 0 && !isLoading ? (
          <StateBlock variant="empty" message="Seçilen aralıkta kayıt bulunamadı." />
        ) : null}
      </section>

      <section className="mt-3 hidden overflow-x-auto rounded-2xl border border-[#DDE7DC] bg-white shadow-sm md:block">
        <table className="min-w-[900px] text-left text-sm">
          <thead className="bg-[#F4F8F4] text-[#315244]">
            <tr>
              <th className="px-3 py-2">Tarih</th>
              <th className="px-3 py-2">Saha</th>
              <th className="px-3 py-2">Başlangıç</th>
              <th className="px-3 py-2">Slot</th>
              <th className="px-3 py-2">Müşteri</th>
              <th className="px-3 py-2">Telefon</th>
              <th className="px-3 py-2">Toplam</th>
              <th className="px-3 py-2">Kapora</th>
              <th className="px-3 py-2">Kalan</th>
              <th className="px-3 py-2">Katılım</th>
              <th className="px-3 py-2">Durum</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.id} className="border-t border-[#EFF4EF] text-[#1F3A2E]">
                <td className="px-3 py-2">{row.date}</td>
                <td className="px-3 py-2">{row.pitch_name}</td>
                <td className="px-3 py-2">{row.start_time}</td>
                <td className="px-3 py-2">{row.slot_count}</td>
                <td className="px-3 py-2">{row.name}</td>
                <td className="px-3 py-2">{row.phone ?? "-"}</td>
                <td className="px-3 py-2">{formatTry(row.total_price)}</td>
                <td className="px-3 py-2">{formatTry(row.deposit)}</td>
                <td className="px-3 py-2">{formatTry(row.remaining)}</td>
                <td className="px-3 py-2">{row.attendance_status}</td>
                <td className="px-3 py-2">
                  <span
                    className={`rounded-lg px-2 py-1 text-xs font-semibold ${
                      row.status === "ACTIVE"
                        ? "bg-[#E8F1EA] text-[#184E3B]"
                        : "bg-[#FDECEA] text-[#B3261E]"
                    }`}
                  >
                    {row.status}
                  </span>
                </td>
              </tr>
            ))}
            {rows.length === 0 && !isLoading ? (
              <tr>
                <td className="px-3 py-4 text-[#5A7568]" colSpan={11}>
                  Seçilen aralıkta kayıt bulunamadı.
                </td>
              </tr>
            ) : null}
          </tbody>
        </table>
      </section>
    </PageShell>
  );
}
