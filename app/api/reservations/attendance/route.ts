import { apiError, apiSuccess } from "@/lib/api-response";
import { callRpc } from "@/lib/rpc";
import { createSupabaseRouteClient } from "@/lib/supabase/route";
import { markAttendanceSchema } from "@/lib/validations";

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

  const parsed = markAttendanceSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz veri",
      400,
    );
  }

  const { error } = await callRpc(supabase, "update_reservation_attendance", {
    p_group_id: parsed.data.groupId,
    p_attendance_status: parsed.data.attendanceStatus,
  });

  if (error) {
    if (error.message.includes("INVALID_ATTENDANCE_STATUS")) {
      return apiError("INVALID_ATTENDANCE_STATUS", "Geçersiz katılım durumu", 422);
    }

    if (error.message.includes("GROUP_NOT_FOUND")) {
      return apiError("UNKNOWN_ERROR", "Rezervasyon bulunamadı", 404);
    }

    return apiError("UNKNOWN_ERROR", error.message, 500);
  }

  return apiSuccess({});
}
