import Link from "next/link";
import {Notice} from "./ui";
export default function Missing(){return <main className="wrap page stack"><Notice error>요청한 페이지 또는 수사 기록을 찾을 수 없습니다.</Notice><Link href="/cases">사건 목록으로 돌아가기 →</Link></main>}
