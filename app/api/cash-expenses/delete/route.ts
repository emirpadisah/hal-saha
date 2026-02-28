import { createSupabaseRouteClient } from "@/lib/supabase/route";
import { deleteExpenseSchema } from "@/lib/validations";
import { apiError, apiSuccess } from "@/lib/api-response";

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

  const parsed = deleteExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz veri",
      400,
    );
  }

  const table = supabase.from("cash_expenses") as unknown as {
    delete: () => {
      eq: (
        column: string,
        value: string,
      ) => { eq: (column: string, value: string) => Promise<{ error: { message: string } | null }> };
    };
  };

  const { error } = await table
    .delete()
    .eq("id", parsed.data.expenseId)
    .eq("facility_id", user.id);

  if (error) {
    return apiError("UNKNOWN_ERROR", error.message, 500);
  }

  return apiSuccess({});
}
