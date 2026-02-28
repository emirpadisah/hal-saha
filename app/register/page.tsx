"use client";

import { FormEvent, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { AuthShell } from "@/components/auth-shell";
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

    try {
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

      if (signUpError) {
        setError(signUpError.message);
        return;
      }

      if (data.session) {
        router.replace("/dashboard");
        router.refresh();
        return;
      }

      setSuccess("Tesis kaydı oluşturuldu. Giriş ekranına yönlendiriliyorsunuz...");
      router.replace("/login?registered=1");
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell
      title="Tesis Kaydı Oluştur"
      subtitle="Dakikalar içinde kurulum yapıp rezervasyon takibini başlatın."
      footer={
        <p>
          Zaten hesabın var mı?{" "}
          <Link className="font-semibold text-[#184E3B]" href="/login">
            Giriş ekranına dön
          </Link>
        </p>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="facilityName">Tesis Adı</Label>
          <Input
            id="facilityName"
            required
            value={form.facilityName}
            onChange={(event) => setForm((prev) => ({ ...prev, facilityName: event.target.value }))}
            placeholder="Ornek Hali Saha"
          />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              type="email"
              required
              autoComplete="email"
              value={form.email}
              onChange={(event) => setForm((prev) => ({ ...prev, email: event.target.value }))}
              placeholder="ornek@tesis.com"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              autoComplete="new-password"
              value={form.password}
              onChange={(event) => setForm((prev) => ({ ...prev, password: event.target.value }))}
              placeholder="En az 6 karakter"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="openingTime">Açılış Saati</Label>
            <Input
              id="openingTime"
              type="time"
              required
              value={form.openingTime}
              onChange={(event) => setForm((prev) => ({ ...prev, openingTime: event.target.value }))}
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="closingTime">Kapanış Saati</Label>
            <Input
              id="closingTime"
              type="time"
              required
              value={form.closingTime}
              onChange={(event) => setForm((prev) => ({ ...prev, closingTime: event.target.value }))}
            />
          </div>
        </div>

        <div className="space-y-1.5">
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
          <p className="text-xs text-[#5F7A6D]">Seçili değer: {slotMinuteText}</p>
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="firstPitchName">İlk Saha Adı</Label>
            <Input
              id="firstPitchName"
              required
              value={form.firstPitchName}
              onChange={(event) => setForm((prev) => ({ ...prev, firstPitchName: event.target.value }))}
              placeholder="Saha 1"
            />
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="firstPitchPrice">Saatlik Ücret (TRY)</Label>
            <Input
              id="firstPitchPrice"
              type="number"
              min={0}
              required
              value={form.firstPitchPrice}
              onChange={(event) => setForm((prev) => ({ ...prev, firstPitchPrice: event.target.value }))}
              placeholder="2000"
            />
          </div>
        </div>

        {error ? (
          <p className="rounded-xl border border-[#F1C9C5] bg-[#FFF5F4] px-3 py-2 text-sm font-medium text-[#B3261E]">
            {error}
          </p>
        ) : null}

        {success ? (
          <p className="rounded-xl border border-[#D8E8DA] bg-[#F4FAF4] px-3 py-2 text-sm font-medium text-[#1E5A34]">
            {success}
          </p>
        ) : null}

        <Button className="min-h-12 gap-2" type="submit" disabled={isLoading}>
          {isLoading ? "Kayıt oluşturuluyor..." : "Tesis Kaydını Tamamla"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </AuthShell>
  );
}
