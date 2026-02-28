import { createSupabaseRouteClient } from "@/lib/supabase/route";
import { createExpenseSchema } from "@/lib/validations";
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

  const parsed = createExpenseSchema.safeParse(body);
  if (!parsed.success) {
    return apiError(
      "VALIDATION_ERROR",
      parsed.error.issues[0]?.message ?? "Geçersiz veri",
      400,
    );
  }

  const table = supabase.from("cash_expenses") as unknown as {
    insert: (values: {
      facility_id: string;
      date: string;
      category: string;
      amount: number;
      note: string | null;
    }) => {
      select: (columns: string) => {
        single: () => Promise<{ data: unknown; error: { message: string } | null }>;
      };
    };
  };

  const { data, error } = await table
    .insert({
      facility_id: user.id,
      date: parsed.data.date,
      category: parsed.data.category,
      amount: parsed.data.amount,
      note: parsed.data.note || null,
    })
    .select("*")
    .single();

  if (error) {
    return apiError("UNKNOWN_ERROR", error.message, 500);
  }

  return apiSuccess({ expense: data });
}
