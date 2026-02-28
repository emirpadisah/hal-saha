import { NextResponse } from "next/server";

export type ApiErrorCode =
  | "UNAUTHORIZED"
  | "VALIDATION_ERROR"
  | "SLOT_CONFLICT"
  | "OUT_OF_HOURS"
  | "INVALID_SLOT_ALIGNMENT"
  | "INVALID_ATTENDANCE_STATUS"
  | "UNKNOWN_ERROR";

export interface ApiErrorBody {
  ok: false;
  code: ApiErrorCode;
  message: string;
}

export type ApiSuccessBody<T extends Record<string, unknown>> = {
  ok: true;
} & T;

export function apiError(
  code: ApiErrorCode,
  message: string,
  status: number,
) {
  return NextResponse.json<ApiErrorBody>(
    {
      ok: false,
      code,
      message,
    },
    { status },
  );
}

export function apiSuccess<T extends Record<string, unknown>>(
  payload: T,
  status = 200,
) {
  return NextResponse.json<ApiSuccessBody<T>>(
    {
      ok: true,
      ...payload,
    },
    { status },
  );
}
