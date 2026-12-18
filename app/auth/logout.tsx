"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import { Button } from "../ui";

export default function Logout() {
  const [pending, setPending] = useState(false);
  const [failed, setFailed] = useState(false);
  async function signOut() {
    setPending(true);
    setFailed(false);
    try {
      const { error } = await createClient().auth.signOut({ scope: "local" });
      if (!error) {
        window.location.replace("/");
        return;
      }
    } catch {
      // Keep the current page when logout cannot be confirmed.
    }
    setFailed(true);
    setPending(false);
  }
  return <>
    <Button className="logout" onClick={signOut} disabled={pending}>
      {pending ? "처리 중…" : "로그아웃"}
    </Button>
    {failed && <span className="logoutError" role="alert">로그아웃하지 못했습니다. 다시 시도해 주세요.</span>}
  </>;
}
