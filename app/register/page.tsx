"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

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
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { registerSchema } from "@/lib/validations";

const slotOptions = [30, 60, 90, 120];

export default function RegisterPage() {
  const router = useRouter();
  const [form, setForm] = useState({
    email: "",
    password: "",
    facilityName: "",
    openingTime: "09:00",
    closingTime: "23:00",
    slotMinutes: "60",
    firstPitchName: "Saha 1",
    firstPitchPrice: "2000",
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [success, setSuccess] = useState<string | null>(null);

  const slotMinuteText = useMemo(() => `${form.slotMinutes} dk`, [form.slotMinutes]);

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSuccess(null);

    const parsed = registerSchema.safeParse({
      ...form,
      slotMinutes: Number(form.slotMinutes),
      firstPitchPrice: Number(form.firstPitchPrice),
    });

    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Form bilgileri geçersiz");
      return;
    }

    setIsLoading(true);
    const supabase = createSupabaseBrowserClient();

    const { data, error: signUpError } = await supabase.auth.signUp({
      email: parsed.data.email,
      password: parsed.data.password,
      options: {
        data: {
          facility_name: parsed.data.facilityName,
          opening_time: parsed.data.openingTime,
          closing_time: parsed.data.closingTime,
          slot_minutes: parsed.data.slotMinutes,
          first_pitch_name: parsed.data.firstPitchName,
          first_pitch_price: parsed.data.firstPitchPrice,
        },
      },
    });

    setIsLoading(false);

    if (signUpError) {
      setError(signUpError.message);
      return;
    }

    if (data.session) {
      router.replace("/dashboard");
      router.refresh();
      return;
    }

    setSuccess("Kayıt oluşturuldu. E-posta onayı kapalıysa giriş yapabilirsiniz.");
    router.replace("/login?registered=1");
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] px-3 py-4">
      <div className="mx-auto max-w-[620px] rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm sm:p-6">
        <h1 className="text-2xl font-bold text-[#16392C]">Tesis Kaydı</h1>
        <p className="mt-1 text-sm text-[#5A7568]">Halı saha yönetimini hemen başlatın.</p>

        <form className="mt-4 space-y-3" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              type="email"
              required
              value={form.email}
              onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="facilityName">Tesis Adı</Label>
            <Input
              id="facilityName"
              required
              value={form.facilityName}
              onChange={(event) => setForm((prev) => ({ ...prev, facilityName: event.target.value }))}
            />
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label htmlFor="openingTime">Açılış</Label>
              <Input
                id="openingTime"
                type="time"
                required
                value={form.openingTime}
                onChange={(event) => setForm((prev) => ({ ...prev, openingTime: event.target.value }))}
              />
            </div>
            <div>
              <Label htmlFor="closingTime">Kapanış</Label>
              <Input
                id="closingTime"
                type="time"
                required
                value={form.closingTime}
                onChange={(event) => setForm((prev) => ({ ...prev, closingTime: event.target.value }))}
              />
            </div>
          </div>

          <div>
            <Label>Slot Süresi</Label>
            <Select
              value={form.slotMinutes}
              onValueChange={(value) => setForm((prev) => ({ ...prev, slotMinutes: value }))}
            >
              <SelectTrigger>
                <SelectValue placeholder="Slot süresi seçin" />
              </SelectTrigger>
              <SelectContent>
                {slotOptions.map((minute) => (
                  <SelectItem key={minute} value={String(minute)}>
                    {minute} dk
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <p className="mt-1 text-xs text-[#5F7A6D]">Seçili: {slotMinuteText}</p>
          </div>

          <div>
            <Label htmlFor="firstPitchName">İlk Saha Adı</Label>
            <Input
              id="firstPitchName"
              required
              value={form.firstPitchName}
              onChange={(event) => setForm((prev) => ({ ...prev, firstPitchName: event.target.value }))}
            />
          </div>

          <div>
            <Label htmlFor="firstPitchPrice">İlk Saha Saatlik Ücret (TRY)</Label>
            <Input
              id="firstPitchPrice"
              type="number"
              min={0}
              required
              value={form.firstPitchPrice}
              onChange={(event) => setForm((prev) => ({ ...prev, firstPitchPrice: event.target.value }))}
            />
          </div>

          {error ? <p className="text-sm font-medium text-[#B3261E]">{error}</p> : null}
          {success ? <p className="text-sm font-medium text-[#184E3B]">{success}</p> : null}

          <Button className="min-h-12" type="submit" disabled={isLoading}>
            {isLoading ? "Kayıt Oluşturuluyor..." : "Kayıt Ol"}
          </Button>
        </form>

        <p className="mt-4 text-sm text-[#5A7568]">
          Zaten hesabın var mı?{" "}
          <Link className="font-semibold text-[#184E3B]" href="/login">
            Giriş Yap
          </Link>
        </p>
      </div>
    </div>
  );
}
