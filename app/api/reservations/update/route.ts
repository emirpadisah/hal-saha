import { createSupabaseRouteClient } from "@/lib/supabase/route";
import { updateReservationSchema } from "@/lib/validations";
import { apiError, apiSuccess, type ApiErrorCode } from "@/lib/api-response";
import { callRpc } from "@/lib/rpc";

const KNOWN_ERROR_CODES: ApiErrorCode[] = [
  "SLOT_CONFLICT",
  "OUT_OF_HOURS",
  "INVALID_SLOT_ALIGNMENT",
];

function extractKnownCode(message: string): ApiErrorCode | null {
  for (const code of KNOWN_ERROR_CODES) {
    if (message.includes(code)) {
      return code;
    }
  }
  return null;
}

export async function POST(request: Request) {
  const supabase = await createSupabaseRouteClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return apiError("UNAUTHORIZED", "Giriş gerekli", 401);
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return apiError("VALIDATION_ERROR", "Geçersiz JSON gövdesi", 400);
  }

  const parsed = updateReservationSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz veri",
      400,
    );
  }

  const payload = parsed.data;
  const { error } = await callRpc(
    supabase,
    "update_reservation_group_slots",
    {
      p_group_id: payload.groupId,
      p_pitch_id: payload.pitchId,
      p_date: payload.date,
      p_start_time: payload.startTime,
      p_slot_count: payload.slotCount,
      p_name: payload.name,
      p_phone: payload.phone || null,
      p_total_price: payload.totalPrice,
      p_deposit: payload.deposit,
      p_note: payload.note || null,
    },
  );

  if (error) {
    const knownCode = extractKnownCode(error.message);

    if (knownCode === "SLOT_CONFLICT") {
      return apiError("SLOT_CONFLICT", "Seçilen slot(lar) dolu", 409);
    }

    if (knownCode) {
      return apiError(knownCode, "Rezervasyon güncellenemedi", 422);
    }

    return apiError("UNKNOWN_ERROR", error.message, 500);
  }

  return apiSuccess({});
}
