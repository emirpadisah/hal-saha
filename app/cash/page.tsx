"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";

import { PageShell } from "@/components/page-shell";
import { Card, CardTitle, CardValue } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { StateBlock } from "@/components/ui/state-block";
import { formatTry } from "@/lib/currency";
import { postJson } from "@/lib/http";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { todayInIstanbul } from "@/lib/slot";
import { createExpenseSchema } from "@/lib/validations";
import type { CashExpense, CashSummary, ReservationGroup } from "@/types/domain";

export default function CashPage() {
  const router = useRouter();
  const [selectedDate, setSelectedDate] = useState(todayInIstanbul());
  const [reservations, setReservations] = useState<ReservationGroup[]>([]);
  const [expenses, setExpenses] = useState<CashExpense[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [expenseCategory, setExpenseCategory] = useState("Hakem");
  const [expenseAmount, setExpenseAmount] = useState("0");
  const [expenseNote, setExpenseNote] = useState("");
  const [isAddingExpense, setIsAddingExpense] = useState(false);
  const [expenseError, setExpenseError] = useState<string | null>(null);

  const supabase = useMemo(() => createSupabaseBrowserClient(), []);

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

    const [{ data: groupsData, error: groupsError }, { data: expenseData, error: expenseQueryError }] =
      await Promise.all([
        supabase
          .from("reservation_groups")
          .select("*")
          .eq("facility_id", user.id)
          .eq("date", selectedDate)
          .order("created_at", { ascending: false }),
        supabase
          .from("cash_expenses")
          .select("*")
          .eq("facility_id", user.id)
          .eq("date", selectedDate)
          .order("created_at", { ascending: false }),
      ]);

    if (groupsError || expenseQueryError) {
      setError(groupsError?.message ?? expenseQueryError?.message ?? "Kasa verileri yüklenemedi.");
      setIsLoading(false);
      return;
    }

    setReservations((groupsData ?? []) as ReservationGroup[]);
    setExpenses((expenseData ?? []) as CashExpense[]);
    setIsLoading(false);
  }

  useEffect(() => {
    void loadCash();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedDate]);

  const summary: CashSummary = useMemo(() => {
    const active = reservations.filter((reservation) => reservation.status === "ACTIVE");

    const totalRevenue = active.reduce((sum, reservation) => sum + reservation.total_price, 0);
    const totalDeposit = active.reduce((sum, reservation) => sum + reservation.deposit, 0);
    const totalExpenses = expenses.reduce((sum, expense) => sum + expense.amount, 0);

    return {
      totalReservations: active.length,
      totalRevenue,
      totalDeposit,
      remaining: totalRevenue - totalDeposit,
      totalExpenses,
      netCash: totalRevenue - totalExpenses,
    };
  }, [reservations, expenses]);

  const cancelledCount = useMemo(
    () => reservations.filter((reservation) => reservation.status === "CANCELLED").length,
    [reservations],
  );

  async function handleAddExpense() {
    setExpenseError(null);

    const parsed = createExpenseSchema.safeParse({
      date: selectedDate,
      category: expenseCategory,
      amount: Number(expenseAmount),
      note: expenseNote,
    });

    if (!parsed.success) {
      setExpenseError(parsed.error.issues[0]?.message ?? "Gider bilgisi geçersiz.");
      return;
    }

    setIsAddingExpense(true);

    try {
      const result = await postJson<{ expense: unknown }>("/api/cash-expenses/create", {
        date: selectedDate,
        category: parsed.data.category,
        amount: parsed.data.amount,
        note: parsed.data.note,
      });

      if (!result.ok) {
        setExpenseError(result.error.message);
        return;
      }

      setExpenses((prev) => [result.data.expense as CashExpense, ...prev]);
      setExpenseAmount("0");
      setExpenseNote("");
    } catch {
      setExpenseError("Gider eklenirken beklenmeyen hata oluştu.");
    } finally {
      setIsAddingExpense(false);
    }
  }

  async function handleDeleteExpense(expenseId: string) {
    const result = await postJson<Record<string, never>>("/api/cash-expenses/delete", {
      expenseId,
    });

    if (!result.ok) {
      setExpenseError(result.error.message);
      return;
    }

    setExpenses((prev) => prev.filter((expense) => expense.id !== expenseId));
  }

  return (
    <PageShell title="Günlük Kasa" subtitle="Gelir, gider ve net kasa takibi">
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
        <Card>
          <CardTitle>Toplam Gider</CardTitle>
          <CardValue>{formatTry(summary.totalExpenses)}</CardValue>
        </Card>
        <Card>
          <CardTitle>Net Kasa</CardTitle>
          <CardValue>{formatTry(summary.netCash)}</CardValue>
        </Card>
        <Card className="sm:col-span-2">
          <CardTitle>Kalan Tahsilat</CardTitle>
          <CardValue>{formatTry(summary.remaining)}</CardValue>
        </Card>
      </section>

      <section className="mt-3 rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm">
        <h2 className="text-base font-semibold text-[#16392C]">Gider Ekle</h2>
        <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-[1fr_160px]">
          <div>
            <Label htmlFor="expenseCategory">Kategori</Label>
            <Input
              id="expenseCategory"
              value={expenseCategory}
              onChange={(event) => setExpenseCategory(event.target.value)}
              placeholder="Hakem, İçecek, Temizlik..."
            />
          </div>
          <div>
            <Label htmlFor="expenseAmount">Tutar (TRY)</Label>
            <Input
              id="expenseAmount"
              type="number"
              min={0}
              value={expenseAmount}
              onChange={(event) => setExpenseAmount(event.target.value)}
            />
          </div>
        </div>

        <div className="mt-2">
          <Label htmlFor="expenseNote">Not</Label>
          <Input
            id="expenseNote"
            value={expenseNote}
            onChange={(event) => setExpenseNote(event.target.value)}
            placeholder="Opsiyonel not"
          />
        </div>

        <Button className="mt-3 min-h-11 sm:w-auto" onClick={handleAddExpense} disabled={isAddingExpense}>
          {isAddingExpense ? "Ekleniyor..." : "Gider Ekle"}
        </Button>

        {expenseError ? <p className="mt-2 text-sm font-medium text-[#B3261E]">{expenseError}</p> : null}
      </section>

      <section className="mt-3 rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm">
        <h2 className="text-base font-semibold text-[#16392C]">Gider Listesi</h2>

        <div className="mt-3 space-y-2">
          {expenses.map((expense) => (
            <article
              key={expense.id}
              className="flex items-center justify-between gap-3 rounded-xl border border-[#E6EEE5] bg-[#FAFCF9] px-3 py-2"
            >
              <div>
                <p className="text-sm font-semibold text-[#16392C]">{expense.category}</p>
                <p className="text-xs text-[#5A7568]">{expense.note || "Not yok"}</p>
              </div>

              <div className="text-right">
                <p className="text-sm font-semibold text-[#B3261E]">-{formatTry(expense.amount)}</p>
                <button
                  type="button"
                  className="mt-1 text-xs font-medium text-[#315244] underline"
                  onClick={() => void handleDeleteExpense(expense.id)}
                >
                  Sil
                </button>
              </div>
            </article>
          ))}

          {expenses.length === 0 && !isLoading ? (
            <StateBlock variant="empty" message="Seçili günde gider kaydı yok." />
          ) : null}
        </div>
      </section>

      {isLoading ? <StateBlock className="mt-3" variant="loading" message="Yükleniyor..." /> : null}
      {error ? <StateBlock className="mt-3" variant="error" message={error} /> : null}
    </PageShell>
  );
}
