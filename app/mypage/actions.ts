"use server";

import {revalidatePath} from "next/cache";
import {requireUser,validName} from "@/lib/supabase/auth";
import {createClient} from "@/lib/supabase/server";

export async function rename(_:string,form:FormData){
  const user=await requireUser("/mypage");
  const raw=form.get("nickname");
  const nickname=typeof raw==="string" ? raw.normalize("NFC").trim() : "";
  if(!validName(nickname)) return "닉네임은 문자, 숫자, 공백, 점, 밑줄, 하이픈으로 1~30자까지 입력하세요.";
  const db=await createClient();
  const {data,error}=await db.from("profiles").update({nickname})
    .eq("id",user.id).select("nickname").single();
  if(error || data?.nickname!==nickname) return "닉네임을 저장하지 못했습니다. 잠시 후 다시 시도해 주세요.";
  revalidatePath("/","layout");
  return "saved";
}
