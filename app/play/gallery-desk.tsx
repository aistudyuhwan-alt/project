"use client";

import {useActionState,useEffect,useRef,useState} from "react";
import {EvidenceImage,type PortraitInfo} from "../case-images";
import {Notebook,useNotes} from "./notes";
import type {Note} from "./note-state";
import type {Progress} from "@/lib/progress";
import {investigate,visitLocation} from "./actions";
import {Button,EvidenceCard,Notice} from "../ui";
import {Interview} from "./interview";
import type { InterviewLine } from "@/lib/ai/types";
import {Investigation} from "./investigation";
import type {Target} from "@/lib/scene";

type Person = PortraitInfo & {id:string;profile:string;initial_statement:string};
type Place = {id:string;name:string;description:string};
type Props = {radio:boolean;title:string;id:string; people:Person[]; places:Place[]; targets:Target[]; lines:InterviewLine[];mode:"gemini"|"mock"|"configured"|"incomplete"; initialNote:Note;progress:Progress};

export default function GalleryDesk({radio,title,id,people,places,targets,lines,initialNote,progress,mode}:Props) {
  const [message,action,saving] = useActionState(investigate,"");
  const dialog=useRef<HTMLDialogElement>(null);
  const [draft,edit]=useState({target:"",motive:"",method:"",evidence:""});
  const [invalid,setInvalid]=useState(false);
  const penalty=progress.hints.reduce((sum,n)=>sum+progress.history[n].cost,0);
  const [opened,setOpened]=useState<number|null>(null);
  const [scanning,setScanning] = useState(false);
  const [talking,setTalking] = useState(false);
  const busy = saving || scanning || talking;
  const items = targets.flatMap(t=>t.evidence ? [t.evidence] : []);
  const [tab,setTab] = useState(1);
  const tabs=useRef<HTMLDivElement>(null);
  const submission=useRef<HTMLDetailsElement>(null);
  function showPanel(index:number) {
    setTab(index);
    if(index===4 && submission.current) submission.current.open=true;
    const bar=tabs.current;
    if(bar && bar.offsetHeight && bar.getBoundingClientRect().top<=1) {
      // The sticky bar stays at the top even when the new panel is shorter.
      requestAnimationFrame(()=>document.getElementById("desk-panels")?.scrollIntoView({block:"start"}));
    }
  }
  const [target,choose] = useState(places[0].id);
  const notes=useNotes(id,initialNote);
  const [visits,setVisits]=useState<string[]>([]);
  const [visitError,setVisitError]=useState("");
  const [attempt,retry]=useState(0);
  const visited=new Set([...progress.places,...visits]);
  const needsVisit=places.some(p=>p.id===target) && !visited.has(target);
  useEffect(()=>{
    if (!needsVisit) return;
    let active=true;
    async function record() {
      const saved=await visitLocation(id,target).catch(()=>null);
      if(!active) return;
      if(saved) {
        setVisits(previous=>Array.from(new Set([...previous,...saved])));
        setVisitError("");
      } else setVisitError(target);
    }
    void record();
    return ()=>{active=false;};
  },[id,target,needsVisit,attempt]);
  const place = places.find(p=>p.id===target);
  const person = people.find(p=>p.id===target);
  const owner = <input type="hidden" name="session" value={id}/>;
  const choices = items.map(item=><option key={item.evidence_id} value={item.evidence_id}>{item.title}</option>);
  function navigation(list: (Place|Person)[]) {
    return list.map(p=><button key={p.id} disabled={busy} aria-pressed={target===p.id}
      onClick={()=>{choose(p.id);showPanel(1)}}>{p.name}
      {"description" in p ? <span>{visited.has(p.id)?"방문 · ":""}{targets.filter(t=>t.location===p.id && t.evidence).length}/3</span> :
        progress.suspects.includes(p.id) && <span>심문함</span>}
    </button>);
  }
  return <main className="desk page stack">
    <div className="row between"><h1>{title}</h1><div className="stack">
      증거 {progress.evidence} / 12<progress value={progress.evidence} max={12}/></div></div>
    <p>{radio?"해설이 일찍 방송된 경위와 개입한 사람을 밝히세요.":"《저녁의 만》을 옮긴 사람과 이유를 밝히세요."} 장소마다 증거가 세 개 있습니다.</p>
    <div className="activity" aria-label="수사 진행 현황">
      <span>방문 장소 <b>{visited.size} / {places.length}</b></span>
      <span>심문한 용의자 <b>{progress.suspects.length} / {people.length}</b></span>
      <span>사용한 힌트 <b>{progress.hints.length} / 3</b></span>
    </div>
    <div className="tabs" ref={tabs} role="group" aria-label="수사 화면 전환">{["대상","조사·심문","힌트·노트","증거","제출"].map((t,i)=>
      <button key={t} disabled={busy} aria-pressed={tab===i} onClick={()=>showPanel(i)}>{t}</button>)}</div>
    {(saving || (message && !scanning && !talking)) && <Notice>{saving ? "확인 중…" : message}</Notice>}
    <div className="columns" id="desk-panels">
      <aside className="panel stack" data-active={tab===0}>
        <h3>조사 장소</h3>{navigation(places)}
        <h3>용의자</h3>{navigation(people)}
      </aside>
      <section className="panel stack" data-active={tab===1 || tab===2}>
        <div className="desk-group" data-active={tab===1}>
        {place && <><small>현장 조사</small><h2>{place.name}</h2><p>{place.description}</p>
          {visitError===target && needsVisit && <><Notice error>방문을 기록하지 못했습니다.</Notice>
            <Button className="secondary" onClick={()=>{setVisitError("");retry(n=>n+1);}}>방문 기록 재시도</Button></>}
          <Investigation key={target} id={id} location={target} targets={targets}
            busy={busy} setScanning={setScanning}/></>}
        {person && <Interview key={person.id} id={id} person={person} items={items}
          lines={lines} mode={mode} busy={busy} setTalking={setTalking}/>}
        </div>
        <div className="desk-group" data-active={tab===2}>
        <h3>단계별 힌트</h3>
        <p>힌트는 단계별로 한 번만 기록됩니다. 다시 보기는 무료입니다. 최종 점수에서 최대 10점을 차감합니다.</p>
        {progress.hints.map(n=>{
          const entry=progress.history[n];
          return <details className="evidence" key={n} open={opened===n}>
            <summary>{n}단계 · 다시 보기</summary>
            <p>{entry.text}</p>
            <small>{entry.at ? new Date(entry.at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul"})+" (한국 시간)" : "이전 기록"} · 감점 {entry.cost}점</small>
          </details>;
        })}
        {progress.next===null ?
          <p role="status">{progress.hints.length===3 ? "모든 힌트를 사용했습니다." : "현재 제공할 힌트가 없습니다. 증거를 더 수집해 보세요."}</p> :
          <details key={"preview-"+progress.next} className="evidence">
            <summary>{progress.next}단계 · {["조사 방향","장소와 진술","증거 연결"][progress.next-1]} 안내</summary>
            <form className="stack mt-3" action={action} onSubmit={()=>setOpened(progress.next)}>
              {owner}
              <input type="hidden" name="step" value={progress.next}/>
              <input type="hidden" name="action" value="hint"/>
              <p>감점 기준은 1단계 2점, 2단계 3점, 3단계 5점입니다. 이번 힌트를 열면 {progress.cost}점이 차감됩니다.</p>
              <Button type="submit" name="confirmHint" value="yes" className="secondary" disabled={busy}>
                {saving ? "확인 중…" : "확인하고 힌트 보기"}
              </Button>
            </form>
          </details>}
        <Notebook notes={notes} disabled={saving}/>
        </div>
      </section>
      <section className="panel stack" data-active={tab===3 || tab===4}>
        <div className="desk-group" data-active={tab===3}>
        <h3>증거함 · {items.length}</h3>
        {!items.length && <p>먼저 현장을 조사해 주세요.</p>}
        {targets.map(t=>t.evidence && <EvidenceCard key={t.token} title={t.evidence.title}
          body={t.evidence.description} source={places.find(p=>p.id===t.location)?.name}
          time={t.evidence.discovered_at}>
          <EvidenceImage session={id} evidence={t.evidence.evidence_id} title={t.evidence.title}/>
        </EvidenceCard>)}
        </div>
        <details ref={submission} data-active={tab===4}><summary>최종 추리 제출</summary>
          <form action={action} className="stack verdict" onSubmit={event=>{
            const submitter=(event.nativeEvent as SubmitEvent).submitter;
            if(dialog.current?.open && submitter?.getAttribute("name")==="confirmed" && !busy && !notes.dirty) {
              dialog.current.close();
              return;
            }
            event.preventDefault();
            const bad=[draft.motive,draft.method].some(text=>!/[가-힣A-Za-z0-9]/.test(text));
            setInvalid(bad);
            if(!bad && !busy && !notes.dirty) {
              dialog.current?.showModal();
              dialog.current?.querySelector(".verdict-review")?.scrollTo(0,0);
            }
          }}>{owner}
            <input type="hidden" name="action" value="finish"/>
            <label>범인<select name="target" required value={draft.target} onChange={e=>edit({...draft,target:e.target.value})}>
              <option value="">선택</option>
              {people.map(p=><option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
            {(["motive","method"] as const).map(key=>
              <label key={key}>{key==="motive"?"범행 동기":"범행 수법"} · {draft[key].length} / 500
                <textarea name={key} rows={4} maxLength={500} required value={draft[key]}
                  placeholder={key==="motive"?"왜 그랬고 무엇을 이루려 했나요?":radio?"조작한 장치와 동작을 순서대로 적어 주세요.":"무엇을 이용해 어떻게 옮겼나요? 도착지도 적어 주세요."}
                  onChange={e=>{setInvalid(false);edit({...draft,[key]:e.target.value});}}/>
              </label>)}
            <label>핵심 증거 · {radio?"조작자를 직접 식별하는 기록":"작품을 옮긴 순간을 기록한 자료"}<select name="evidence" required
              value={draft.evidence} onChange={e=>edit({...draft,evidence:e.target.value})}>
              <option value="">선택</option>{choices}</select></label>
            {invalid && <Notice error>동기와 수법에 공백이나 기호만 입력할 수 없습니다.</Notice>}
            {!items.length && <Notice>증거를 한 개 이상 수집해야 제출할 수 있습니다.</Notice>}
            {notes.dirty && <Notice>추리 노트를 저장한 후 제출할 수 있습니다.</Notice>}
            <Button type="submit" disabled={busy||notes.dirty||!items.length}>{saving ? "처리 중…" : "답안 확인"}</Button>
            <dialog ref={dialog} aria-labelledby="verdict-title" className="verdict-dialog">
              <section className="stack">
                <div className="verdict-review stack">
                <h2 id="verdict-title">수사를 종료할까요?</h2>
                <p>제출하면 이 회차가 종료되며 답안을 수정할 수 없습니다.</p>
                <p>범인 · {people.find(p=>p.id===draft.target)?.name}</p>
                <p>동기 · {draft.motive}</p><p>수법 · {draft.method}</p>
                <p>핵심 증거 · {items.find(i=>i.evidence_id===draft.evidence)?.title}</p>
                <p>힌트 감점 · {penalty}점 (최저 0점)</p>
                </div>
                <div className="row flex-wrap">
                  <Button type="button" className="secondary" onClick={()=>dialog.current?.close()}>계속 수사</Button>
                  <Button type="submit" name="confirmed" value="yes" disabled={busy||notes.dirty}>최종 제출 및 채점</Button>
                </div>
              </section>
            </dialog>
          </form>
        </details>
      </section>
    </div>
  </main>;
}
