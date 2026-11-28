import { createClient } from "@supabase/supabase-js";
import type { AppDatabase } from "./schema";
import { publicKeyValid } from "./utils";
const url =
  import.meta.env.VITE_SUPABASE_URL ||
  "https://hotmvdyexbhuygxhecjz.supabase.co";
const key =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_xS0KSO4SGXdsyikGXXhy1w_siJHNlCM";
if (!publicKeyValid(key))
  throw new Error("HOMORA requires a public Supabase key.");
export const sb = createClient<AppDatabase>(url, key);
// New RPC contracts are separate from the snapshot of the unchanged production schema.
export async function rpc<T>(
  name: string,
  args: Record<string, unknown> = {},
): Promise<T> {
  const { data, error } = await sb.rpc(name as never, args as never);
  if (error) throw error;
  return data as T;
}
export async function result<T>(
  q: PromiseLike<{ data: T | null; error: { message: string } | null }>,
): Promise<T> {
  const { data, error } = await q;
  if (error) throw new Error(error.message);
  return data as T;
}
// PostgREST caps a response at 1,000 rows by default. Financial totals must not
// silently become totals of only the first response. Use a deterministic order.
export async function allRows<T>(
  page: (
    from: number,
    to: number,
  ) => PromiseLike<{ data: T[] | null; error: { message: string } | null }>,
): Promise<T[]> {
  const rows: T[] = [];
  const size = 500;
  for (let from = 0; ; from += size) {
    const batch = await result(page(from, from + size - 1));
    rows.push(...batch);
    if (batch.length < size) return rows;
  }
}
