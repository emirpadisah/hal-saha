interface RpcLikeClient {
  rpc: (
    fn: string,
    args?: Record<string, unknown>,
  ) => Promise<{ data: unknown; error: { message: string } | null }>;
}

export async function callRpc<T>(
  client: unknown,
  fn: string,
  args?: Record<string, unknown>,
): Promise<{ data: T | null; error: { message: string } | null }> {
  return (client as RpcLikeClient).rpc(fn, args) as Promise<{
    data: T | null;
    error: { message: string } | null;
  }>;
}
