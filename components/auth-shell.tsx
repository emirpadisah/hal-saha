"use client";

import { CalendarClock, CircleDollarSign, ShieldCheck } from "lucide-react";

interface AuthShellProps {
  title: string;
  subtitle: string;
  children: React.ReactNode;
  footer: React.ReactNode;
}

const highlights = [
  {
    title: "Slot Bazlı Takvim",
    description: "Çakışma olmadan saha doluluk yönetimi.",
    icon: CalendarClock,
  },
  {
    title: "Günlük Kasa",
    description: "Tahsilat, kapora ve kalan tutar tek ekranda.",
    icon: CircleDollarSign,
  },
  {
    title: "Güvenli Erişim",
    description: "Supabase Auth + tenant izolasyonu ile koruma.",
    icon: ShieldCheck,
  },
];

export function AuthShell({ title, subtitle, children, footer }: AuthShellProps) {
  return (
    <div className="relative min-h-screen overflow-hidden bg-[radial-gradient(circle_at_top,#F7FBF5,#EEF4EE_52%,#E8F0E8)] px-3 py-5 sm:px-4 md:py-8">
      <div className="pointer-events-none absolute -top-28 -left-24 h-64 w-64 rounded-full bg-[#BFD9C5]/35 blur-3xl" />
      <div className="pointer-events-none absolute -right-20 bottom-10 h-60 w-60 rounded-full bg-[#D8E9DA]/55 blur-3xl" />

      <div className="relative mx-auto grid w-full max-w-[1040px] gap-4 md:grid-cols-[1.1fr_1fr] md:gap-5">
        <section className="hidden rounded-3xl border border-[#DDE7DC] bg-[linear-gradient(150deg,#16392C_0%,#1E4A39_55%,#2C614C_100%)] p-6 text-white shadow-xl md:flex md:flex-col">
          <div>
            <p className="inline-flex rounded-full bg-white/10 px-3 py-1 text-xs font-semibold tracking-wide">
              HALI SAHA YONETIM
            </p>
            <h1 className="mt-4 text-3xl font-bold leading-tight">
              Operasyonu tek panelden, mobil hizinda yonet.
            </h1>
            <p className="mt-3 text-sm text-[#D8E7DD]">
              Rezervasyon, kasa ve rapor akisini sade bir arayuzde birlestirir.
            </p>
          </div>

          <div className="mt-6 space-y-3">
            {highlights.map((item) => {
              const Icon = item.icon;
              return (
                <article
                  key={item.title}
                  className="rounded-2xl border border-white/15 bg-white/8 p-3"
                >
                  <div className="flex items-start gap-3">
                    <span className="mt-0.5 inline-flex h-8 w-8 items-center justify-center rounded-lg bg-white/15">
                      <Icon className="h-4 w-4" />
                    </span>
                    <div>
                      <p className="text-sm font-semibold">{item.title}</p>
                      <p className="mt-0.5 text-xs text-[#D9E9DE]">{item.description}</p>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        </section>

        <section className="rounded-3xl border border-[#DDE7DC] bg-white p-4 shadow-xl sm:p-6">
          <div className="mb-5">
            <p className="text-xs font-semibold tracking-wide text-[#4C6A5D]">HALI SAHA</p>
            <h2 className="mt-1 text-2xl font-bold text-[#16392C]">{title}</h2>
            <p className="mt-1 text-sm text-[#5A7568]">{subtitle}</p>
          </div>

          {children}

          <div className="mt-5 border-t border-[#E8EFE7] pt-4 text-sm text-[#5A7568]">{footer}</div>
        </section>
      </div>
    </div>
  );
}
