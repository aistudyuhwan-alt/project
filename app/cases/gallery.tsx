import {PublicImage} from "../case-images";
import Link from "next/link";
import { createClient } from "@/lib/supabase/server";
import { currentUser } from "@/lib/supabase/auth";
import { checkAuthError, supported, type CaseInfo } from "@/lib/cases";
import { Empty, Icon, Notice } from "../ui";

export function CaseMeta({item}:{item:CaseInfo}) {
  return <div className="meta">
    <span className="badge"><Icon name="difficulty" size={16}/>
      {{easy:"쉬움",normal:"보통",hard:"어려움"}[item.difficulty]}</span>
    <span><Icon name="clock" size={16}/>{item.estimated_minutes}분</span>
    <span>{supported(item) ? "플레이 가능" : "준비 중"}</span>
  </div>;
}

export function Cover({item}:{item:CaseInfo}) {
  return <PublicImage kind="covers" bucket={item.thumbnail_bucket} path={item.thumbnail_path} alt={item.title+" 사건 표지"}>
    {item.slug==="last-exhibition" ? <div className="painting"/> :
    <div className="empty"><Icon name="file" size={56}/></div>}
  </PublicImage>;
}

export default async function Catalog({featured=false}:{featured?:boolean}) {
  const user = await currentUser();
  if (!user) return <Link className="panel empty" href="/login?next=/cases">
    <Icon name="file" size={36}/>로그인하고 공개 사건을 확인하세요 →</Link>;
  const db = await createClient();
  const query = db.from("cases").select("*,game_sessions(id,started_at)")
    .eq("published",true).eq("game_sessions.user_id",user.id).eq("game_sessions.status","active")
    .order("started_at",{referencedTable:"game_sessions",ascending:false})
    .limit(1,{referencedTable:"game_sessions"}).order("playable",{ascending:false}).order("title");
  if (featured) query.limit(1);
  const {data,error,status} = await query.returns<(CaseInfo & {game_sessions:{id:string}[]})[]>();
  checkAuthError(status,"/cases");
  if (error) return <Notice error>사건 목록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</Notice>;
  if (!data.length) return <div className="panel"><Empty>현재 공개된 사건이 없습니다.</Empty></div>;
  return data.map(item=>{
    const session = item.game_sessions[0];
    return <article className="panel case" key={item.id}>
      <Cover item={item}/>
      <div className="caseText"><small>CASE FILE · V{item.version}</small>
        <h2><Link href={"/cases/"+item.slug}>{item.title}</Link></h2>
        <p>{item.summary}</p><CaseMeta item={item}/>
        <div className="row mt-5">
          <Link href={"/cases/"+item.slug} className="btn secondary">사건 상세 <Icon name="arrow"/></Link>
          {session && supported(item) && <Link href={"/play/"+session.id} className="btn">이어하기</Link>}
        </div>
      </div>
    </article>;
  });
}
