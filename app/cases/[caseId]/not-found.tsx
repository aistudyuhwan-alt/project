import Link from "next/link";
import { Notice } from "../../ui";
export default function MissingCase() {
  return <main className="wrap page stack"><Notice error>존재하지 않거나 공개되지 않은 사건입니다.</Notice>
    <Link href="/cases">사건 목록으로 →</Link></main>;
}
