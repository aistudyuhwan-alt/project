import Link from "next/link";
import { currentUser, readProfile } from "@/lib/supabase/auth";
import { createClient } from "@/lib/supabase/server";
import Logout from "./logout";

export default async function Account() {
  const user = await currentUser();
  if (!user) return <>
    <Link href="/login">로그인</Link>
    <Link className="btn" href="/signup">회원가입</Link>
  </>;
  const { data } = await readProfile(await createClient(), user);
  return <>
    <Link href="/mypage" className="max-w-24 truncate">{data?.nickname || "프로필 미생성"}</Link>
    <Logout/>
  </>;
}
