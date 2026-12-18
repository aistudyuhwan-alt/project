import type { Metadata } from "next";
import Header from "./header";
import { Suspense } from "react";
import Account from "./auth/account";
import "./globals.css";

export const metadata: Metadata = {
  title: "TRACE | AI 추리 게임",
  description: "증거와 진술 속에 숨겨진 진실을 추적하는 싱글 플레이 추리 게임",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return <html lang="ko" className="dark"><body>
    <Suspense fallback={<header><div className="wrap brand">TRACE</div></header>}>
      <Header account={<Suspense fallback={<span>확인 중…</span>}><Account/></Suspense>}/>
    </Suspense>
    <Suspense fallback={<main className="empty">화면을 불러오는 중…</main>}>{children}</Suspense>
  </body></html>
}
