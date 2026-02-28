# Hali Saha Mobil-First Webapp

Turkiye'deki hali saha isletmeleri icin gelistirilmis, slot bazli rezervasyon ve kasa yonetimi web uygulamasi.

## Stack

- Next.js 16 (App Router) + TypeScript
- TailwindCSS
- Radix UI (custom components)
- Supabase (Postgres + Auth + RLS)
- `@supabase/auth-helpers-nextjs`
- Zod

## Ozellikler

- Register / Login (Supabase Auth email + password)
- Tesis ayarlari (acilis, kapanis, slot suresi, saha listesi)
- Saat bazli fiyat tarifesi (gun + saat araligi + saha bazli)
- Takvim ekrani (tarih + saha secimi, bos/dolu slot)
- Coklu slot rezervasyon (atomik conflict korumali)
- Rezervasyonda katilim durumu (PENDING / ARRIVED / NO_SHOW)
- Rezervasyon iptali (status: `CANCELLED`)
- Gunluk kasa ozeti
- Tarih araligi raporu + CSV export (`;` delimiter, UTF-8 BOM)
- Musteri kartlari (gecmis rezervasyon, no-show, toplam ciro)
- Dashboard doluluk yuzdesi + saatlik heatmap
- Demo seed data (`demo@demo.com / demo1234`)

## Proje Yapisi

- `app/`: Next.js App Router sayfalari ve API route'lari
- `components/`: UI ve ekran bilesenleri
- `lib/`: env, supabase client, form schema, slot/csv/currency helper'lari
- `types/`: domain ve Supabase tipleri
- `supabase/migrations/`: DB migration dosyalari
- `supabase/sql/`: RLS policy script'leri
- `scripts/`: operasyon script'leri (`seed-demo.ts`)

## 1) Supabase Project Setup

1. Supabase'de yeni proje olustur.
2. `Authentication > Providers > Email` aktif olsun.
3. Gerekirse email confirm davranisini proje ihtiyacina gore ayarla (local testte kapatilabilir).
4. SQL Editor'u ac.

## 2) SQL Migration ve RLS

Asagidaki dosyalari sirasiyla calistir:

1. [`supabase/migrations/20260227_001_init.sql`](supabase/migrations/20260227_001_init.sql)
2. [`supabase/sql/rls_policies.sql`](supabase/sql/rls_policies.sql)

Bu adimlar:
- Tum tablolari olusturur
- Auth user trigger ile `facilities` + ilk `pitch` olusturur
- RPC fonksiyonlarini ekler:
  - `create_reservation_with_slots`
  - `cancel_reservation_group`
- RLS tenant izolasyonunu aktif eder (`facility_id = auth.uid()`)

## 3) Environment Variables

Proje kokunde `.env.local` olustur:

```env
NEXT_PUBLIC_SUPABASE_URL=YOUR_SUPABASE_URL
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_ANON_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SUPABASE_SERVICE_ROLE_KEY
```

## 4) Run Dev

```bash
npm install
npm run dev
```

Kalite komutlari:

```bash
npm run lint
npm run build
```

Uygulama:
- Register: `/register`
- Login: `/login`
- Dashboard: `/dashboard`
- Customers: `/customers`
- Cash: `/cash`
- Reports: `/reports`

## 5) Demo Seed

```bash
npm run seed:demo
```

Script su islemleri yapar:
- `demo@demo.com / demo1234` kullanicisini idempotent olusturur
- Tesis ve 2 saha varligini garanti eder
- Istanbul bugunu icin 3 rezervasyon olusturur

## 6) Deploy to Vercel

1. Repoyu Vercel'e bagla.
2. Proje ayarlarinda su env'leri ekle:
- `NEXT_PUBLIC_SUPABASE_URL`
- `NEXT_PUBLIC_SUPABASE_ANON_KEY`
- `SUPABASE_SERVICE_ROLE_KEY` (sadece seed/yonetim islemleri icin)
3. Build komutu: `npm run build`
4. Start komutu: `npm run start`

## Notlar

- Para alanlari `int` (TRY) olarak tutulur.
- Zaman dilimi uygulama mantiginda `Europe/Istanbul` bazlidir.
- Online odeme, SMS, marketplace, rol sistemi, lig/turnuva, paket sistemi kapsam disidir.
