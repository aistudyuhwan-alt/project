"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./ui";

export default function Header({account}:{account:React.ReactNode}){
 const path=usePathname();
 return <header><div className="wrap">
 <Link href="/" className="brand"><Icon name="print" size={33}/>TRACE</Link>
 <nav>{[["/","홈"],["/cases","사건 목록"],["/mypage","내 기록"]].map(([url,text])=>
 <Link key={url} href={url} aria-current={path===url||path.startsWith(url+"/")?"page":undefined}>{text}</Link>)}</nav>
 <div className="account">{account}</div>
 </div></header>
}
