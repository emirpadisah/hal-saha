import { createClient } from "@supabase/supabase-js";

const DEMO_EMAIL = "demo@demo.com";
const DEMO_PASSWORD = "demo1234";

const DEMO_META = {
  facility_name: "Demo Halı Saha",
  opening_time: "09:00",
  closing_time: "23:00",
  slot_minutes: 60,
  first_pitch_name: "Saha 1",
  first_pitch_price: 1800,
};

function todayInIstanbul(): string {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Europe/Istanbul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

type AnyClient = ReturnType<typeof createClient>;

async function findOrCreateDemoUser(adminClient: AnyClient): Promise<string> {
  const users: { id: string; email?: string | null }[] = [];
  let page = 1;

  while (true) {
    const { data, error } = await adminClient.auth.admin.listUsers({ page, perPage: 200 });
    if (error) throw error;

    users.push(...(data.users ?? []).map((user) => ({ id: user.id, email: user.email })));

    if (!data.users || data.users.length < 200) break;
    page += 1;
  }

  const existing = users.find((user) => user.email?.toLowerCase() === DEMO_EMAIL);
  if (existing) {
    return existing.id;
  }

  const { data: created, error: createError } = await adminClient.auth.admin.createUser({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
    email_confirm: true,
    user_metadata: DEMO_META,
  });

  if (createError || !created.user) {
    throw createError ?? new Error("Demo kullanıcı oluşturulamadı");
  }

  return created.user.id;
}

async function ensureFacility(adminClient: AnyClient, facilityId: string) {
  const { data: facility, error: facilityError } = await adminClient
    .from("facilities")
    .select("id")
    .eq("id", facilityId)
    .maybeSingle();

  if (facilityError) throw facilityError;

  if (!facility) {
    const { error } = await adminClient.from("facilities").insert({
      id: facilityId,
      name: DEMO_META.facility_name,
      opening_time: DEMO_META.opening_time,
      closing_time: DEMO_META.closing_time,
      slot_minutes: DEMO_META.slot_minutes,
    });

    if (error) throw error;
  }
}

async function ensurePitches(adminClient: AnyClient, facilityId: string) {
  const { data: pitches, error: pitchError } = await adminClient
    .from("pitches")
    .select("id,name")
    .eq("facility_id", facilityId)
    .order("created_at", { ascending: true });

  if (pitchError) throw pitchError;

  const current = pitches ?? [];
  if (current.length === 0) {
    const { error } = await adminClient.from("pitches").insert([
      {
        facility_id: facilityId,
        name: "Saha 1",
        default_hourly_price: 1800,
      },
      {
        facility_id: facilityId,
        name: "Saha 2",
        default_hourly_price: 2200,
      },
    ]);

    if (error) throw error;
    return;
  }

  if (current.length === 1) {
    const { error } = await adminClient.from("pitches").insert({
      facility_id: facilityId,
      name: "Saha 2",
      default_hourly_price: 2200,
    });

    if (error) throw error;
  }
}

async function seedReservations(adminClient: AnyClient, appClient: AnyClient, facilityId: string, date: string) {
  const { data: pitches, error: pitchError } = await adminClient
    .from("pitches")
    .select("id,name")
    .eq("facility_id", facilityId)
    .order("created_at", { ascending: true });

  if (pitchError) throw pitchError;
  if (!pitches || pitches.length < 2) {
    throw new Error("Seed için en az 2 saha gerekli");
  }

  await adminClient
    .from("reservation_slots")
    .delete()
    .eq("facility_id", facilityId)
    .eq("date", date);

  await adminClient
    .from("reservation_groups")
    .delete()
    .eq("facility_id", facilityId)
    .eq("date", date);

  const samples = [
    {
      pitchId: pitches[0].id,
      startTime: "18:00",
      slotCount: 2,
      name: "Ahmet Yılmaz",
      phone: "05001234567",
      totalPrice: 3600,
      deposit: 1000,
      note: "Demo seed",
    },
    {
      pitchId: pitches[1].id,
      startTime: "19:00",
      slotCount: 1,
      name: "Mehmet Demir",
      phone: "05007654321",
      totalPrice: 2200,
      deposit: 500,
      note: "Demo seed",
    },
    {
      pitchId: pitches[0].id,
      startTime: "21:00",
      slotCount: 1,
      name: "Can Kaya",
      phone: null,
      totalPrice: 1800,
      deposit: 0,
      note: "Demo seed",
    },
  ];

  const rpcClient = appClient as unknown as {
    rpc: (
      fn: string,
      args: Record<string, unknown>,
    ) => Promise<{ data: unknown; error: { message: string } | null }>;
  };

  for (const sample of samples) {
    const { error } = await rpcClient.rpc("create_reservation_with_slots", {
      p_pitch_id: sample.pitchId,
      p_date: date,
      p_start_time: sample.startTime,
      p_slot_count: sample.slotCount,
      p_name: sample.name,
      p_phone: sample.phone,
      p_total_price: sample.totalPrice,
      p_deposit: sample.deposit,
      p_note: sample.note,
    });

    if (error) throw error;
  }
}

async function main() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? process.env.SUPABASE_ANON_KEY;

  if (!supabaseUrl || !serviceRoleKey || !anonKey) {
    throw new Error(
      "Eksik env. NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_ANON_KEY (veya SUPABASE_ANON_KEY), SUPABASE_SERVICE_ROLE_KEY gerekli.",
    );
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const appClient = createClient(supabaseUrl, anonKey, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
  });

  const facilityId = await findOrCreateDemoUser(adminClient);
  await ensureFacility(adminClient, facilityId);
  await ensurePitches(adminClient, facilityId);

  const { error: signInError } = await appClient.auth.signInWithPassword({
    email: DEMO_EMAIL,
    password: DEMO_PASSWORD,
  });

  if (signInError) throw signInError;

  const date = todayInIstanbul();
  await seedReservations(adminClient, appClient, facilityId, date);

  console.log("Demo seed tamamlandı:", { email: DEMO_EMAIL, password: DEMO_PASSWORD, date });
}

main().catch((error) => {
  console.error("Seed hatası:", error);
  process.exit(1);
});
