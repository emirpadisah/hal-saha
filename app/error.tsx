"use client";

import { useEffect } from "react";

import { Button } from "@/components/ui/button";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <html lang="tr">
      <body>
        <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E6CFCD] bg-white p-5 shadow-sm">
            <h1 className="text-xl font-bold text-[#8D1F1A]">Bir Hata Oluştu</h1>
            <p className="mt-2 text-sm text-[#5A7568]">
              İşlem tamamlanamadı. Lütfen tekrar deneyin.
            </p>
            <Button className="mt-4 min-h-12" onClick={reset}>
              Tekrar Dene
            </Button>
          </div>
        </main>
      </body>
    </html>
  );
}
