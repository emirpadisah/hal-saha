"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ArrowRight } from "lucide-react";

import { AuthShell } from "@/components/auth-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { loginSchema } from "@/lib/validations";

function LoginContent() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  const info =
    searchParams.get("registered") === "1"
      ? "Kayıt başarılı. Şimdi hesabınızla giriş yapabilirsiniz."
      : null;

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);

    const parsed = loginSchema.safeParse({ email, password });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Bilgiler geçersiz");
      return;
    }

    setIsLoading(true);

    try {
      const supabase = createSupabaseBrowserClient();
      const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);

      if (signInError) {
        setError(signInError.message);
        return;
      }

      router.replace("/dashboard");
      router.refresh();
    } finally {
      setIsLoading(false);
    }
  }

  return (
    <AuthShell
      title="Panele Giriş"
      subtitle="Rezervasyon, kasa ve raporlarınızı tek merkezden yönetin."
      footer={
        <p>
          Hesabın yok mu?{" "}
          <Link className="font-semibold text-[#184E3B]" href="/register">
            Tesis kaydı oluştur
          </Link>
        </p>
      }
    >
      <form className="space-y-4" onSubmit={onSubmit}>
        <div className="space-y-1.5">
          <Label htmlFor="email">E-posta</Label>
          <Input
            id="email"
            type="email"
            autoComplete="email"
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="ornek@tesis.com"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="password">Şifre</Label>
          <Input
            id="password"
            type="password"
            autoComplete="current-password"
            required
            minLength={6}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            placeholder="••••••••"
          />
        </div>

        {info ? (
          <p className="rounded-xl border border-[#D8E8DA] bg-[#F4FAF4] px-3 py-2 text-sm font-medium text-[#1E5A34]">
            {info}
          </p>
        ) : null}

        {error ? (
          <p className="rounded-xl border border-[#F1C9C5] bg-[#FFF5F4] px-3 py-2 text-sm font-medium text-[#B3261E]">
            {error}
          </p>
        ) : null}

        <Button className="min-h-12 gap-2" type="submit" disabled={isLoading}>
          {isLoading ? "Giriş yapılıyor..." : "Giriş Yap"}
          <ArrowRight className="h-4 w-4" />
        </Button>
      </form>
    </AuthShell>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#DDE7DC] bg-white p-4 text-sm text-[#5A7568] shadow-sm">
            Yükleniyor...
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
