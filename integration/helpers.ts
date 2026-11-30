import { expect } from "vitest";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
const url = process.env.VITE_SUPABASE_URL!;
if (!url || !["127.0.0.1", "localhost"].includes(new URL(url).hostname))
  throw new Error("Integration tests require the disposable local stack");
const key = process.env.VITE_SUPABASE_PUBLISHABLE_KEY!;
const mailUrl = process.env.HOMORA_LOCAL_MAIL_URL!;
export const marker = String(Date.now());
export const password = "Local-QA-" + crypto.randomUUID();
export const client = () =>
  createClient(url, key, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
      detectSessionInUrl: false,
    },
  });
export const service = createClient(
  url,
  process.env.HOMORA_LOCAL_SERVICE_ROLE_KEY!,
  {
    auth: { persistSession: false, autoRefreshToken: false },
  },
);
type SuccessData<T> = T extends { error: null; data: infer D }
  ? D
  : T extends { data: infer D }
    ? NonNullable<D>
    : undefined;
export async function success<T extends { error: { message: string } | null }>(
  promise: PromiseLike<T>,
): Promise<SuccessData<T>> {
  const response = await promise;
  expect(response.error?.message).toBeUndefined();
  if (response.error) throw new Error(response.error.message);
  return ("data" in response ? response.data : undefined) as SuccessData<T>;
}
export async function rpc<T>(
  c: SupabaseClient,
  name: string,
  args: Record<string, unknown> = {},
) {
  return (await success(c.rpc(name, args))) as T;
}
export async function verifyEmail(
  c: Pick<SupabaseClient, "auth">,
  email: string,
  type: "signup" | "recovery" = "signup",
) {
  const deadline = Date.now() + 20000;
  while (Date.now() < deadline) {
    const search = await (
      await fetch(
        mailUrl + "/api/v1/search?query=" + encodeURIComponent("to:" + email),
      )
    ).json();
    for (const message of search.messages || []) {
      const body = await (
        await fetch(mailUrl + "/api/v1/message/" + message.ID)
      ).json();
      const raw = String(body.HTML || body.Text || "").replaceAll("&amp;", "&");
      const match = raw.match(
        /https?:\/\/[^\s"<>]+\/auth\/v1\/verify\?[^\s"<>]+/,
      );
      if (!match) continue;
      const link = new URL(match[0]);
      if (link.searchParams.get("type") !== type) continue;
      const token = link.searchParams.get("token");
      if (!token) continue;
      await success(c.auth.verifyOtp({ token_hash: token, type }));
      // Auth and PostgREST containers can straddle an iat second boundary.
      // Wait only for that known local clock skew; surface every other API error.
      const acceptedBy = Date.now() + 5000;
      while (true) {
        const session = await success(c.auth.getSession());
        const probe = await fetch(url + "/rest/v1/profiles?select=id&limit=1", {
          headers: {
            apikey: key,
            Authorization: "Bearer " + session.session!.access_token,
          },
        });
        if (probe.ok) break;
        const error = (await probe.json()) as { message: string };
        if (
          !error.message?.includes("JWT issued at future") ||
          Date.now() >= acceptedBy
        )
          throw new Error(error.message);
        await new Promise((resolve) => setTimeout(resolve, 200));
      }
      return;
    }
    await new Promise((resolve) => setTimeout(resolve, 200));
  }
  throw new Error(
    "Confirmation email was not delivered to the local mail server",
  );
}
export async function signup(name: string) {
  const c = client(),
    email = `${name}-${marker}@homora.test`;
  const signed = await success(
    c.auth.signUp({ email, password, options: { data: { full_name: name } } }),
  );
  expect(signed.session).toBeNull();
  expect(signed.user?.id).toBeTruthy();
  await verifyEmail(c, email);
  return { c, email, id: signed.user!.id };
}
