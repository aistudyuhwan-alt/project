"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { ensureProfile, validName, verifiedUser } from "@/lib/supabase/auth";
import { destination, returnCookie } from "@/lib/supabase/paths";

function text(form: FormData, key: string) {
  const value = form.get(key);
  return typeof value === "string" ? value : "";
}

function authError(code?: string) {
  switch (code) {
    case "invalid_credentials": return "이메일 또는 비밀번호가 올바르지 않습니다.";
    case "email_not_confirmed": return "이메일 인증을 먼저 완료해 주세요. 스팸함도 확인해 주세요.";
    case "email_exists":
    case "user_already_exists": return "가입 정보를 확인하거나 기존 계정으로 로그인해 주세요.";
    case "weak_password": return "비밀번호가 보안 기준에 맞지 않습니다. 문자, 숫자, 기호를 조합해 주세요.";
    case "email_address_invalid":
    case "validation_failed": return "이메일 주소와 입력 정보를 확인해 주세요.";
    case "over_email_send_rate_limit":
      return "인증 메일 발송 한도에 도달했습니다. 나중에 다시 가입해 주세요.";
    case "over_request_rate_limit": return "요청이 너무 많습니다. 잠시 후 다시 시도해 주세요.";
    case "signup_disabled": return "현재 회원가입이 중단되어 있습니다.";
    default: return "인증 요청을 처리하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  }
}

function callbackUrl() {
  const site = process.env.SITE_URL || (process.env.NODE_ENV === "development" ? "http://localhost:3000" : "");
  if (!URL.canParse(site)) return null;
  const url = new URL(site);
  if (url.protocol !== "https:" && !(url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return null;
  return url.origin + "/auth/callback";
}

export async function authenticate(_: string, form: FormData) {
  const mode = text(form, "mode");
  if (form.getAll("mode").length !== 1 || (mode !== "signup" && mode !== "login")) {
    return "인증 요청이 올바르지 않습니다. 페이지를 새로고침해 주세요.";
  }
  const signup = mode === "signup";
  const email = text(form, "email").trim();
  const password = text(form, "password");
  const nickname = text(form, "nickname").trim();
  const next = destination(text(form, "next"));
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) return "이메일 주소를 확인해 주세요.";
  if (!password || password.length > 256) return "비밀번호를 확인해 주세요.";
  if (signup && !validName(nickname)) return "닉네임은 문자, 숫자, 공백, 점, 밑줄, 하이픈으로 1~30자까지 입력하세요.";
  if (signup && password.length < 8) return "비밀번호를 8자 이상 입력해 주세요.";
  if (signup && password !== text(form, "confirm")) return "비밀번호가 일치하지 않습니다.";

  try {
    const client = await createClient();
    if (await verifiedUser(client)) return "이미 로그인되어 있습니다. 다른 계정을 사용하려면 로그아웃해 주세요.";
    if (signup) {
      const emailRedirectTo = callbackUrl();
      if (!emailRedirectTo) return "서비스 주소 설정이 필요합니다. 관리자에게 문의해 주세요.";
      const { data, error } = await client.auth.signUp({
        email, password, options: { emailRedirectTo, data: { nickname } },
      });
      if (error) return authError(error.code);
      if (!data.session) {
        (await cookies()).set(returnCookie, next, {
          httpOnly: true, sameSite: "lax", secure: emailRedirectTo.startsWith("https:"),
          path: "/auth/callback", maxAge: 3600,
        });
        return "confirm";
      }
    } else {
      const { error } = await client.auth.signInWithPassword({ email, password });
      if (error) return authError(error.code);
    }
    const user = await verifiedUser(client);
    if (!user) return "이메일 인증과 로그인 상태를 확인해 주세요.";
    await ensureProfile(client, user);
  } catch {
    return "연결에 실패했습니다. 네트워크 상태를 확인해 주세요.";
  }
  revalidatePath("/", "layout");
  redirect(next);
}

export async function retryProfile() {
  const client = await createClient();
  const user = await verifiedUser(client);
  if (!user) redirect("/login?next=/mypage");
  const saved = await ensureProfile(client, user);
  revalidatePath("/", "layout");
  redirect(saved ? "/mypage" : "/mypage?profile=failed");
}
