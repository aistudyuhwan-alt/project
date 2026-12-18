import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { createClient } from "./server";
import { loginPath } from "./paths";
import type { User } from "@supabase/supabase-js";

type Client = Awaited<ReturnType<typeof createClient>>;

export async function verifiedUser(client: Client) {
  const { data, error } = await client.auth.getUser();
  const user = data.user;
  return !error && user?.email_confirmed_at && !user.is_anonymous ? user : null;
}

export const currentUser = cache(async () => verifiedUser(await createClient()));

export async function requireUser(path: string) {
  const user = await currentUser();
  if (!user) redirect(loginPath(path)+"&reason=expired");
  return user;
}

export function validName(name: unknown): name is string {
  return typeof name === "string" && /^[\p{L}\p{N} _.-]{1,30}$/u.test(name) && !!name.trim();
}

export async function readProfile(client: Client, user: User) {
  return client.from("profiles").select("nickname").eq("id", user.id).maybeSingle();
}

// profiles.id defaults to auth.uid(). Never accept an owner ID from a form.
export async function ensureProfile(client: Client, user: User) {
  const existing = await readProfile(client, user);
  if (existing.error) return false;
  if (existing.data) return true;
  const name: unknown = user.user_metadata?.nickname;
  const nickname = validName(name) ? name.trim() : "탐정";
  const { error } = await client.from("profiles").insert({ nickname });
  if (!error) return true;
  return error.code === "23505" && !!(await readProfile(client, user)).data;
}
