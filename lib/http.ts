export interface ApiClientError {
  ok: false;
  code: string;
  message: string;
}

export async function postJson<TSuccess extends Record<string, unknown>>(
  url: string,
  body: Record<string, unknown>,
): Promise<
  | { ok: true; status: number; data: TSuccess & { ok: true } }
  | { ok: false; status: number; error: ApiClientError }
> {
  const response = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });

  const json = (await response.json()) as unknown;
  const isObject = typeof json === "object" && json !== null;
  const okValue = isObject && "ok" in json ? (json as { ok?: unknown }).ok : undefined;
  const codeValue =
    isObject && "code" in json ? (json as { code?: unknown }).code : undefined;
  const messageValue =
    isObject && "message" in json
      ? (json as { message?: unknown }).message
      : undefined;

  if (!response.ok || okValue !== true) {
    return {
      ok: false,
      status: response.status,
      error: {
        ok: false,
        code: typeof codeValue === "string" ? codeValue : "UNKNOWN_ERROR",
        message: typeof messageValue === "string" ? messageValue : "İstek başarısız oldu.",
      },
    };
  }

  return {
    ok: true,
    status: response.status,
    data: json as TSuccess & { ok: true },
  };
}
