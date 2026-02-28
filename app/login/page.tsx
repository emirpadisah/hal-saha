"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";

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
      ? "Kayıt başarılı. Hesabınızla giriş yapabilirsiniz."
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
    const supabase = createSupabaseBrowserClient();
    const { error: signInError } = await supabase.auth.signInWithPassword(parsed.data);
    setIsLoading(false);

    if (signInError) {
      setError(signInError.message);
      return;
    }

    router.replace("/dashboard");
    router.refresh();
  }

  return (
    <div className="min-h-screen bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] px-3 py-4">
      <div className="mx-auto max-w-[520px] rounded-2xl border border-[#DDE7DC] bg-white p-4 shadow-sm sm:p-6">
        <h1 className="text-2xl font-bold text-[#16392C]">Giriş Yap</h1>
        <p className="mt-1 text-sm text-[#5A7568]">Rezervasyon ve kasa ekranlarına erişin.</p>

        <form className="mt-4 space-y-3" onSubmit={onSubmit}>
          <div>
            <Label htmlFor="email">E-posta</Label>
            <Input
              id="email"
              type="email"
              required
              value={email}
              onChange={(event) => setEmail(event.target.value)}
            />
          </div>

          <div>
            <Label htmlFor="password">Şifre</Label>
            <Input
              id="password"
              type="password"
              required
              minLength={6}
              value={password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>

          {error ? <p className="text-sm font-medium text-[#B3261E]">{error}</p> : null}
          {info ? <p className="text-sm font-medium text-[#184E3B]">{info}</p> : null}

          <Button className="min-h-12" type="submit" disabled={isLoading}>
            {isLoading ? "Giriş Yapılıyor..." : "Giriş Yap"}
          </Button>
        </form>

        <p className="mt-4 text-sm text-[#5A7568]">
          Hesabın yok mu?{" "}
          <Link className="font-semibold text-[#184E3B]" href="/register">
            Kayıt Ol
          </Link>
        </p>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] px-3 py-4">
          <div className="mx-auto max-w-[520px] rounded-2xl border border-[#DDE7DC] bg-white p-4 text-sm text-[#5A7568] shadow-sm sm:p-6">
            Yükleniyor...
          </div>
        </div>
      }
    >
      <LoginContent />
    </Suspense>
  );
}
