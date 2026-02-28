import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#DDE7DC] bg-white p-5 text-center shadow-sm">
        <h1 className="text-2xl font-bold text-[#16392C]">Sayfa Bulunamadı</h1>
        <p className="mt-2 text-sm text-[#5A7568]">
          Aradığınız sayfa kaldırılmış veya taşınmış olabilir.
        </p>
        <div className="mt-4">
          <Link
            href="/dashboard"
            className="inline-flex min-h-12 w-full items-center justify-center rounded-xl bg-[#184E3B] px-4 text-sm font-semibold text-white transition hover:bg-[#143f30]"
          >
            Takvime Dön
          </Link>
        </div>
      </div>
    </main>
  );
}
