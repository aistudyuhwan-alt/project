import Link from "next/link";
import {requireUser,readProfile} from "@/lib/supabase/auth";
import {createClient} from "@/lib/supabase/server";
import {retryProfile} from "../auth/actions";
import {Button,Empty,Icon,Notice,Title} from "../ui";
import {Nickname} from "./nickname";
import {isHistory,pageNumber,type HistoryData} from "./records";

const korea=new Intl.DateTimeFormat("ko-KR",{
  year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",
  hourCycle:"h23",timeZone:"Asia/Seoul",
});

function Pages({data,active=false}:{data:HistoryData;active?:boolean}){
  const page=active?data.activePage:data.completedPage;
  const total=Math.ceil((active?data.activeCount:data.stats.games)/data.size);
  if(total<2) return null;
  const href=(p:number)=>"/mypage?active="+(active?p:data.activePage)+
    "&completed="+(active?data.completedPage:p)+(active?"#ongoing":"#finished");
  return <div className="record-pages" role="navigation" aria-label={active?"진행 중 목록":"완료 목록"}>
    {page>1 && <Link href={href(page-1)}>← 이전</Link>}
    <span aria-current="page">{page} / {total}</span>
    {page<total && <Link href={href(page+1)}>다음 →</Link>}
  </div>;
}

function Records({data}:{data:HistoryData}){
  const {stats,active,completed}=data;
  return <>
    <section className="stack" aria-label="개인 통계">
      <dl className="record-stats">
        {Object.entries({
          "완료한 게임":stats.games+"회","서로 다른 해결 사건":stats.cases+"건",
          "평균 점수":stats.average===null?"—":stats.average.toFixed(1)+"점",
          "최고 점수":stats.best===null?"—":stats.best+"점",
        }).map(([label,value])=><div className="panel" key={label}><dt>{label}</dt><dd>{value}</dd></div>)}
      </dl>
      <p>완료한 회차만 집계합니다. 같은 사건을 여러 번 완료해도 해결 사건은 한 건으로 셉니다. 시각은 한국 기준입니다.</p>
    </section>
    <section className="stack" id="ongoing">
      <h2><Icon name="search" size={22}/>진행 중인 사건 <em>{data.activeCount}</em></h2>
      {active.length===0 && <div className="panel"><Empty>
        {stats.games?"진행 중인 사건이 없습니다.":"첫 사건을 선택하면 여기에서 수사를 이어갈 수 있습니다."}
        <Link className="btn" href="/cases">사건 선택하기</Link></Empty></div>}
      {active.map(item=><article key={item.id} className="panel record-entry">
        <div><h3>{item.title ?? "비공개 사건"}</h3>
          <p>마지막 플레이 <time dateTime={item.at}>{korea.format(new Date(item.at))}</time></p></div>
        <strong>발견한 증거 {item.evidence}개</strong>
        {item.title && <Link className="btn" href={"/play/"+item.id}>이어하기 →</Link>}
      </article>)}
      <Pages data={data} active/>
    </section>
    <section className="stack" id="finished">
      <h2><Icon name="file" size={22}/>완료한 사건 <em>{stats.games}</em></h2>
      {!completed.length && <p>최종 추리를 제출하면 점수와 사건 해설을 다시 볼 수 있습니다.</p>}
      {completed.map(item=><article key={item.id} className="panel record-entry">
        <div><h3>{item.title ?? "비공개 사건"}</h3>
          <p>완료 <time dateTime={item.at}>{korea.format(new Date(item.at))}</time></p></div>
        <strong>{item.score===null?"점수 미확인":item.score+"점"} · 힌트 {item.hints}개</strong>
        {item.title && <Link className="btn secondary" href={"/results/"+item.id}>결과 다시 보기 →</Link>}
      </article>)}
      <Pages data={data}/>
    </section>
  </>;
}

export default async function History({searchParams}:PageProps<"/mypage">){
  const user=await requireUser("/mypage");
  const db=await createClient();
  const query=await searchParams;
  const [profile,history]=await Promise.all([
    readProfile(db,user),
    db.rpc("trace_my_records",{p_active:pageNumber(query.active),p_completed:pageNumber(query.completed)}),
  ]);
  return <main className="wrap page stack records">
    <Title tag="MY RECORDS">내 기록</Title>
    <section className="panel profile record-profile">
      <div><h2><Icon name="print" size={28}/>{profile.data?.nickname ?? "내 프로필"}</h2>
        <p>이메일 · {user.email ?? "등록된 이메일 없음"}</p></div>
      {profile.data ? <Nickname name={profile.data.nickname}/> : <div className="stack">
        <Notice error={!!profile.error || query.profile==="failed"}>
          {profile.error?"프로필을 불러올 수 없습니다.":"프로필을 다시 생성해 주세요."}
        </Notice>
        <form action={retryProfile}><Button type="submit">프로필 생성 재시도</Button></form>
      </div>}
    </section>
    {history.error || !isHistory(history.data) ? <>
      <Notice error>수사 기록을 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.</Notice>
      <a href="/mypage">다시 불러오기</a>
    </> : <Records data={history.data}/>}
  </main>;
}
