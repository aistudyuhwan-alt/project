import Link from "next/link";
import { Notice } from "../../ui";
export default function MissingSession() {
  return <main className="wrap page stack"><Notice error>내 기록에서 해당 플레이 회차를 찾을 수 없습니다.</Notice>
    <Link href="/mypage">내 기록으로 →</Link></main>;
}
