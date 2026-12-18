import {Portrait} from "../../case-images";
import Link from "next/link";
import {notFound} from "next/navigation";
import {requireUser} from "@/lib/supabase/auth";
import {createClient} from "@/lib/supabase/server";
import {findCase,supported,checkAuthError} from "@/lib/cases";
import {Notice,Title} from "../../ui";
import {CaseMeta,Cover} from "../gallery";
import {startGame} from "../../play/actions";
import Start from "../start";

export default async function Brief({params,searchParams}:PageProps<"/cases/[caseId]">) {
  const {caseId} = await params;
  const path = "/cases/"+caseId;
  const user = await requireUser(path);
  const {item,failed} = await findCase(caseId);
  if (failed) return <main className="wrap page"><Notice error>사건 정보를 조회하지 못했습니다.</Notice></main>;
  if (!item) notFound();
  const db = await createClient();
  const [people,latest,active] = await Promise.all([
    db.from("suspects").select("id,name,profile,portrait_bucket,portrait_path").eq("case_id",item.id).order("name"),
    db.from("game_sessions").select("id").eq("user_id",user.id).eq("case_id",item.id)
      .order("started_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle(),
    db.from("game_sessions").select("id").eq("user_id",user.id).eq("case_id",item.id)
      .eq("status","active").order("started_at",{ascending:false}).order("id",{ascending:false}).limit(1).maybeSingle(),
  ]);
  for (const result of [people,latest,active]) checkAuthError(result.status,path);
  const previous = latest.data?.id ?? null;
  const issue = (await searchParams).error;
  return <main className="wrap page stack">
    <Link href="/cases">← 사건 목록</Link>
    <article className="panel brief"><Cover item={item}/>
      <div className="stack">
        <Title tag="CASE BRIEF">{item.title}</Title><CaseMeta item={item}/>
        <h3>사건 배경</h3><p>{item.background || item.summary}</p>
        <h3>수사 브리핑</h3><p>{item.briefing || "수사 브리핑을 준비하고 있습니다."}</p>
        {issue && <Notice error>{issue==="unavailable" ? "현재 시작할 수 없는 사건입니다." : "회차를 생성하지 못했습니다. 페이지를 새로고침한 뒤 다시 시도해 주세요."}</Notice>}
        {people.error || latest.error || active.error ? <Notice error>등장인물 또는 회차를 조회하지 못했습니다.</Notice> :
          !supported(item) ? <Notice>준비 중인 사건입니다. 공개된 소개만 확인할 수 있습니다.</Notice> :
          <>
            {active.data && <p>새 게임을 시작해도 기존 회차는 내 기록에 남습니다.</p>}
            <div className="row flex-wrap">
              {active.data && <Link className="btn" href={"/play/"+active.data.id}>이어하기</Link>}
              <form action={startGame.bind(null,item.id,previous)}><Start previous={!!previous}/></form>
            </div>
          </>}
      </div>
    </article>
    <h2>등장인물</h2>
    <div className="grid gap-4 md:grid-cols-2">
      {people.data?.map(person=><article key={person.id} className="panel profile stack">
        <h3><Portrait person={person}/>{person.name}</h3><p>{person.profile}</p>
      </article>)}
      {people.data?.length===0 && <p>공개된 등장인물이 없습니다.</p>}
    </div>
  </main>;
}
