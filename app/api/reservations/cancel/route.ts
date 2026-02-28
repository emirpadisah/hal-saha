import { createSupabaseRouteClient } from "@/lib/supabase/route";
import { cancelReservationSchema } from "@/lib/validations";
import { apiError, apiSuccess } from "@/lib/api-response";
import { callRpc } from "@/lib/rpc";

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

  const parsed = cancelReservationSchema.safeParse(body);

  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz veri",
      400,
    );
  }

  const { error } = await callRpc(supabase, "cancel_reservation_group", {
    p_group_id: parsed.data.groupId,
  });

  if (error) {
    return apiError("UNKNOWN_ERROR", error.message, 500);
  }

  return apiSuccess({});
}
