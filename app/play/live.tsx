import {notFound,redirect} from "next/navigation";
import Link from "next/link";
import {galleryRpc,gallerySession} from "@/lib/gallery";
import {Notice,Title} from "../ui";
import {getScene} from "@/lib/scene";
import {providerMode} from "@/lib/ai";
import type {InterviewLine} from "@/lib/ai/types";
import type {createClient} from "@/lib/supabase/server";
import {progressFor} from "@/lib/progress";
import {validNote} from "./note-state";
import {startGame} from "./actions";
import GalleryDesk from "./gallery-desk";

async function conversation(db:Awaited<ReturnType<typeof createClient>>,id:string) {
  const lines:InterviewLine[]=[];
  for (;;) {
    const {data,error}=await db.from("interrogations")
      .select("id,request_id,suspect_id,role,content,response_mode,presented_id")
      .eq("session_id",id).gt("id",lines.at(-1)?.id ?? 0).order("id").limit(500)
      .returns<InterviewLine[]>();
    if(error) return null;
    if(!data.length) return lines;
    lines.push(...data);
    if(data.length<500) return lines;
  }
}

export async function LiveDesk({id}:{id:string}) {
  const run = await gallerySession(id);
  if (!run) notFound();
  if ("problem" in run) return <main className="wrap page"><Notice error>{run.problem}</Notice></main>;
  if (run.status==="completed") redirect("/results/"+id);
  const {db} = run;
  const [places,people,scene,chat,note,progress] = await Promise.all([
    db.from("locations").select("id,name,description").eq("case_id",run.caseId).order("id"),
    db.from("suspects").select("id,name,profile,initial_statement,portrait_bucket,portrait_path").eq("case_id",run.caseId).order("id"),
    getScene(run.user.id,id),
    conversation(db,id),
    db.from("detective_notes").select("body,revision,saved_at").eq("session_id",id).single(),
    progressFor(run.user.id,id),
  ]);
  if (places.data?.length!==4 || people.data?.length!==4 || !scene || !chat || !validNote(note.data) || !progress)
    return <main className="wrap page stack"><Notice error>사건 기록을 불러오지 못했습니다.</Notice><a className="btn" href={"/play/"+id}>다시 불러오기</a></main>;
  return <GalleryDesk radio={run.slug==="early-bell"} key={id} title={run.title} id={id} places={places.data} people={people.data}
    targets={scene.targets} lines={chat} mode={providerMode()} initialNote={note.data} progress={progress.progress}/>;
}

type Verdict = {
  score:number; completed:string; explanation:string;
  timeline:[string,string][];
  statements:[string,string,string][];
  proof:string;
  grading:null|{points:number[];costs:Record<string,number>;facts:boolean[]};
  rows:[string,string,number,boolean][];
};

function validVerdict(value:unknown):value is Verdict {
  if(!value || typeof value!=="object") return false;
  const v=value as Verdict;
  const tuples=(list:unknown,size:number)=>Array.isArray(list) && list.length>0 &&
    list.every(row=>Array.isArray(row) && row.length===size && row.every(x=>typeof x==="string" && x.trim()));
  if(!tuples(v.timeline,2) || !tuples(v.statements,3) || typeof v.proof!=="string" ||
    !Number.isInteger(v.score) || v.score<0 || v.score>100) return false;
  if(!(typeof v.explanation==="string" && !!v.explanation.trim() &&
    typeof v.completed==="string" && Number.isFinite(Date.parse(v.completed)) &&
    Array.isArray(v.rows) && v.rows.length===4 &&
    v.rows.every(row=>Array.isArray(row) && row.length===4 &&
      typeof row[0]==="string" && typeof row[1]==="string" &&
      Number.isInteger(row[2]) && row[2]>=0 && typeof row[3]==="boolean") &&
    v.rows.reduce((sum,row)=>sum+row[2],0)===100)) return false;
  const g=v.grading;
  if(g===null) return v.rows.reduce((sum,row)=>sum+(row[3]?row[2]:0),0)===v.score;
  if(!g || !Array.isArray(g.points) || g.points.length!==4 ||
    !g.points.every((n,i)=>Number.isInteger(n) && n>=0 && n<=v.rows[i][2] && (n===v.rows[i][2])===v.rows[i][3]) ||
    !Array.isArray(g.facts) || g.facts.length!==4 || !g.facts.every(f=>typeof f==="boolean") ||
    !g.costs || typeof g.costs!=="object" || Array.isArray(g.costs) ||
    !Object.entries(g.costs).every(([step,cost])=>/^[123]$/.test(step) && Number.isInteger(cost) && cost>=0 && cost<=10)) return false;
  return Math.max(0,g.points.reduce((a,b)=>a+b,0)-Object.values(g.costs).reduce((a,b)=>a+b,0))===v.score;
}

export async function LiveReport({id}:{id:string}) {
  const run = await gallerySession(id,"results");
  if (!run) notFound();
  if ("problem" in run) return <main className="wrap page"><Notice error>{run.problem}</Notice></main>;
  if (run.status!=="completed") redirect("/play/"+id);
  const [report,stats,note,latest] = await Promise.all([
    galleryRpc("trace_report",run.user.id,{p_session:id}),
    progressFor(run.user.id,id),
    run.db.from("detective_notes").select("body").eq("session_id",id).single(),
    run.db.from("game_sessions").select("id").eq("user_id",run.user.id).eq("case_id",run.caseId)
      .order("started_at",{ascending:false}).order("id",{ascending:false}).limit(1).single(),
  ]);
  const verdict:unknown=report.data;
  if(report.error || !validVerdict(verdict)) return <main className="wrap page stack">
    <Notice error>채점 기록과 해설을 불러오지 못했습니다. 제출 결과는 유지됩니다.</Notice>
    <a href={"/results/"+id}>다시 불러오기</a>
  </main>;
  const points=verdict.grading?.points ?? verdict.rows.map(row=>row[3]?row[2]:0);
  const raw=points.reduce((a,b)=>a+b,0);
  const costs=Object.entries(verdict.grading?.costs ?? {});
  const criteria=run.slug==="early-bell" ? ["동생의 패배 방지","재경기 유도","덮개 열기","파란 해설 버튼 누르기"] : ["공동 작가 표기 회복","인계 지연 목적","도록함 뒤칸에 은닉","수장고로 이동"];
  const labels=["범인","범행 동기","범행 수법","핵심 증거"];
  return <main className="wrap page stack">
    <Title tag="CASE REPORT">{run.title}</Title>
    <article className="panel report stack">
      <h2>수사 완료 <em>{verdict.score} / 100점</em></h2>
      <p>{new Date(verdict.completed).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})} (한국 시간) · 4개 항목 중 {verdict.rows.filter(row=>row[3]).length}개 정답</p>
      <p>원점수 {raw}점 · 힌트 감점 {raw-verdict.score}점</p>
      {costs.length>0 && <p>{costs.map(([step,cost])=>step+"단계 −"+cost+"점").join(" · ")} (최저 0점)</p>}
      {!verdict.grading && <small>이전 객관식 회차로 힌트 감점이 적용되지 않았습니다.</small>}
      {verdict.rows.map(([mine,answer,max,correct],i)=>
        <div className="stack flex-col gap-2" key={labels[i]}>
          <h3 className="justify-between">{labels[i]} <em>{correct?"정답":points[i]?"부분 정답":"오답"} · {points[i]} / {max}점</em></h3>
          <p>내 답안 · {mine}</p>
          <p><strong>정답 · {answer}</strong></p>
          {verdict.grading && (i===1 || i===2) && <ul>
            {verdict.grading.facts.map((hit,index)=>Math.floor(index/2)===i-1 &&
              <li key={index}>{hit?"인정":"미인정"} · {criteria[index]} ({index%2?10:max-10}점)</li>)}
          </ul>}
        </div>)}
      <h3>실제 사건 타임라인</h3>
      <ol>{verdict.timeline.map(([time,event])=><li key={time}><time>{time}</time>{event}</li>)}</ol>
      <h3>핵심 증거가 가리키는 사실</h3>
      <p>{verdict.rows[3][1]} · {verdict.proof}</p>
      {run.slug==="early-bell" ? <p>조작 시각과 누른 손가락이 함께 남았습니다.</p> : <p>작품이 사라진 시간 안에 누가 어떤 방법으로 액자를 옮겼는지 직접 확인할 수 있는 기록입니다.</p>}
      <h3>진술과 실제 행적</h3>
      <ul>{verdict.statements.map(([name,alibi,hidden])=><li key={name}><strong>{name}</strong> · {alibi}<p>숨긴 사실 · {hidden}</p></li>)}</ul>
      <h3>사건 해설</h3><p>{verdict.explanation}</p>
      <h3>수사 진행 기록</h3>
      {stats ? <p>증거 {stats.progress.evidence}개 · 방문 {stats.progress.places.length}곳 · 심문 {stats.progress.suspects.length}명 · 힌트 {stats.progress.hints.length}개</p>
        : <Notice error>진행 기록을 불러오지 못했습니다.</Notice>}
      <h3>내 추리 노트</h3>
      {note.error ? <Notice error>노트를 불러오지 못했습니다.</Notice> :
        <p className="whitespace-pre-wrap">{note.data.body || "작성한 노트가 없습니다."}</p>}
    </article>
    <div className="row flex-wrap">
      {latest.data ? <form action={startGame.bind(null,run.caseId,latest.data.id)}>
        <button className="btn" type="submit">다시 플레이</button>
      </form> : <Link href={"/cases/"+run.caseId}>다시 플레이</Link>}
      <Link className="btn secondary" href="/cases">사건 목록</Link>
      <Link href="/mypage">내 기록으로 →</Link>
    </div>
  </main>;
}
