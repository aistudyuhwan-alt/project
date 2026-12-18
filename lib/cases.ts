import "server-only";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { loginPath } from "@/lib/supabase/paths";
import { isId } from "./gallery";

export type CaseInfo = {
  id: string; slug: string; title: string; summary: string;
  background: string | null; briefing: string | null;
  estimated_minutes: number; difficulty: "easy" | "normal" | "hard";
  thumbnail_bucket:string; thumbnail_path:string|null;
  playable: boolean; version: number;
};

export function supported(item: CaseInfo) {
  return item.playable && ["last-exhibition","early-bell"].includes(item.slug) && item.version === 1;
}

export function checkAuthError(status: number, path: string) {
  if (status === 401) redirect(loginPath(path) + "&reason=expired");
}

export async function findCase(key: string) {
  if (!/^[a-z0-9-]{1,128}$/.test(key)) return { item: null, failed: false };
  const db = await createClient();
  const {data,error,status} = await db.from("cases").select("*").eq("published",true)
    .eq(isId(key) ? "id" : "slug",key).maybeSingle<CaseInfo>();
  checkAuthError(status,"/cases/"+key);
  return {item:data,failed:!!error};
}
