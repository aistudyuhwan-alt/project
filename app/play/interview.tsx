"use client";

import {useEffect,useRef,useState} from "react";
import {Portrait,type PortraitInfo} from "../case-images";
import {Button,Notice} from "../ui";
import {useRouter} from "next/navigation";
import {questionLimit,validUsage,type Usage} from "@/lib/ai/contract";
import type {InterviewLine,Mode} from "@/lib/ai/types";
import type {Clue} from "@/lib/scene";

const labels:Record<Mode,string> = {
  mock:"데모 응답", ai:"AI 응답", script:"지정 진술", fallback:"기본 응답",
};
const errors = {
  invalid:"질문 또는 제시한 증거를 확인해 주세요.",
  timeout:"AI 응답 시간이 초과됐습니다. 추가 차감 없이 기본 진술로 마칠 수 있습니다.",
  provider:"AI 연결에 실패했습니다. 같은 요청을 기본 진술로 마칠 수 있습니다. 추가 차감은 없습니다.",
  login:"로그인이 만료됐습니다. 다시 로그인해 주세요.",
  rate_limit:"최근 요청 한도에 도달했습니다. 남은 횟수가 갱신되면 다시 시도해 주세요.",
  session_limit:"이 회차에서 심문 횟수를 모두 사용했습니다. 현장 조사와 추리 제출은 계속할 수 있습니다.",
  busy:"이 회차의 이전 질문을 처리 중입니다. 잠시 후 같은 질문을 다시 시도하세요.",
  unavailable:"진행 중인 본인 회차에서만 질문할 수 있습니다.",
  error:"대화 저장을 확인하지 못했습니다. 같은 질문을 다시 시도해 주세요.",
  stale:"다른 창에서 대화가 추가됐습니다. 최근 진술을 확인하고 다시 질문하세요.",
};

type Props = {
  id:string; person:PortraitInfo & {id:string;profile:string;initial_statement:string};
  items:Clue[]; lines:InterviewLine[]; mode:"gemini"|"mock"|"configured"|"incomplete";
  busy:boolean; setTalking:(value:boolean)=>void;
};

export function Interview({id,person,items,lines,mode,busy,setTalking}:Props) {
  const [question,setQuestion]=useState("");
  const [evidence,setEvidence]=useState("");
  const [pending,setPending]=useState(false);
  const [error,setError]=useState<keyof typeof errors|null>(null);
  const router=useRouter();
  const [usage,setUsage]=useState<Usage|null>(null);
  const [unavailable,setUnavailable]=useState(false);
  const generation=useRef(0);
  const request=useRef("");
  const lock=useRef(false);
  const log=useRef<HTMLDivElement>(null);
  // Show only pairs confirmed by the DB, while the background refresh updates
  // progress. Reconcile by request ID, including rapid consecutive sends.
  const [confirmedPairs,setConfirmedPairs]=useState<{request:string;question:string;answer:string}[]>([]);
  const transcript=lines.filter(l=>l.suspect_id===person.id);
  const savedIds=new Set(transcript.map(line=>line.request_id));
  const additions=confirmedPairs.filter(pair=>!savedIds.has(pair.request));
  const lineCount=transcript.length+additions.length*2;
  useEffect(()=>{
    if(log.current) log.current.scrollTop=log.current.scrollHeight;
  },[lineCount]);

  useEffect(()=>{
    let active=true;
    let timer:ReturnType<typeof setTimeout>;
    const channel=typeof BroadcastChannel==="undefined"?null:new BroadcastChannel("trace-usage");
    async function refresh(){
      clearTimeout(timer);
      if(lock.current || document.hidden) return;
      const seq=++generation.current;
      try{
        const res=await fetch("/api/interview?session="+encodeURIComponent(id),{
          cache:"no-store",signal:AbortSignal.timeout(8000),
        });
        const body=await res.json();
        if(!active || seq!==generation.current) return;
        if(!res.ok || !validUsage(body.usage)) throw Error();
        setUsage(body.usage);
        setUnavailable(false);
        setError(old=>old==="rate_limit" && body.usage.userLeft>0 ? null : old);
        if(body.usage.refreshAfter) timer=setTimeout(refresh,body.usage.refreshAfter*1000+250);
      }catch{
        if(active && seq===generation.current){
          setUnavailable(true);
          timer=setTimeout(refresh,15000);
        }
      }
    }
    const onFocus=()=>void refresh();
    timer=setTimeout(refresh,0);
    channel?.addEventListener("message",onFocus);
    window.addEventListener("focus",onFocus);
    document.addEventListener("visibilitychange",onFocus);
    return ()=>{
      active=false;
      clearTimeout(timer);
      channel?.close();
      window.removeEventListener("focus",onFocus);
      document.removeEventListener("visibilitychange",onFocus);
    };
  },[id,pending]);

  function edit() {
    request.current="";
    setError(null);
  }
  async function send() {
    if(lock.current || busy || (!question.trim() && !evidence)) return;
    lock.current=true;
    generation.current++;
    setTalking(true);
    setPending(true);
    setError(null);
    try {
      request.current ||= crypto.randomUUID();
      const response=await fetch("/api/interview",{
        method:"POST",cache:"no-store",signal:AbortSignal.timeout(35000),
        headers:{"Content-Type":"application/json","X-Trace-Interview":"1"},
        body:JSON.stringify({session:id,suspect:person.id,question,evidence:evidence || null,request:request.current}),
      });
      const {usage:remaining,code,confirmed}=await response.json();
      if(validUsage(remaining)){
        setUsage(remaining);
        setUnavailable(false);
      }
      if(typeof BroadcastChannel!=="undefined"){
        const channel=new BroadcastChannel("trace-usage");
        channel.postMessage("refresh");
        channel.close();
      }
      if(response.ok && code==="ok") {
        if(confirmed?.request===request.current && confirmed.question===question.trim() &&
           typeof confirmed.answer==="string" && confirmed.answer.length>0 && confirmed.answer.length<=600){
          setConfirmedPairs(previous=>[...previous.filter(pair=>!savedIds.has(pair.request)),confirmed]);
        }
        router.refresh();
        setQuestion("");
        setEvidence("");
        edit();
      } else {
        if(code==="stale" || code==="busy") router.refresh();
        setError(typeof code==="string" && Object.hasOwn(errors,code)?code as keyof typeof errors:"error");
      }
    } catch {
      setError("error");
    } finally {
      lock.current=false;
      setTalking(false);
      setPending(false);
    }
  }

  return <>
    <div className="row between flex-wrap">
      <small>용의자 심문</small>
      <span className="badge">{mode==="mock" ? "데모 응답 모드" :
        mode==="gemini" ? "Gemini 3.1 Flash-Lite" : mode==="configured" ? "외부 AI 설정됨" : "AI 설정 미완료"}</span>
    </div>
    <h2><Portrait key={person.id} person={person}/>{person.name}</h2><p>{person.profile}</p>
    {mode==="gemini" && <p>Gemini에는 질문과 관련된 최근 일반 대화 최대 4쌍 또는 이 용의자가 이미 인정한 진술 중 필요한 한 문장만 보냅니다. 개인정보는 입력하지 마세요.</p>}
    {mode!=="gemini" && mode!=="configured" && <p>외부 AI에 연결되지 않았습니다. 준비된 대사와 증거로 심문할 수 있습니다.</p>}
    <div className="quota" role="status">
      {unavailable ? "남은 횟수를 확인하지 못했습니다. 잠시 후 자동으로 갱신합니다." :
        usage ? <>최근 {usage.seconds}초 계정 잔여 {usage.userLeft} / {usage.userLimit}회 · 이 회차 잔여 {usage.sessionLeft} / {usage.sessionLimit}회</> :
        "심문 한도를 확인하는 중…"}
    </div>
    <p>데모와 증거 제시도 1회씩 사용합니다. 응답 실패 시 같은 요청으로 재시도하면 추가로 차감하지 않습니다.</p>
    <div className="transcript" role="log" ref={log} aria-label={person.name+" 심문 기록"}>
      <article><b>{person.name} · 첫 진술</b><p>{person.initial_statement}</p></article>
      {transcript.map(line=><article key={line.id} className={line.role==="user"?"detective":""}>
        <b>{line.role==="user"?"수사관":person.name}
          {line.response_mode && " · "+labels[line.response_mode]}</b>
        {line.presented_id && <p className="proof">증거 제시 · {items.find(i=>i.evidence_id===line.presented_id)?.title}</p>}
        <p>{line.content}</p>
      </article>)}
      {additions.map(pair=><div className="contents" key={pair.request}>
        <article className="detective"><b>수사관</b><p>{pair.question}</p></article>
        <article><b>{person.name} · {labels.ai}</b><p>{pair.answer}</p></article>
      </div>)}
    </div>
    <form className="stack" onSubmit={event=>{event.preventDefault();void send();}}>
      <label>질문 <span className="text-sm font-normal">{question.length} / {questionLimit}</span>
        <textarea rows={3} maxLength={questionLimit} value={question} disabled={busy}
          placeholder="사건 당시 어디에 있었나요?"
          onChange={event=>{edit();setQuestion(event.target.value);}}/>
      </label>
      <label>수집한 증거 제시
        <select value={evidence} disabled={busy || !items.length}
          onChange={event=>{edit();setEvidence(event.target.value);}}>
          <option value="">{items.length?"증거 없이 질문하기":"수집한 증거가 없습니다"}</option>
          {items.map(item=><option key={item.evidence_id} value={item.evidence_id}>{item.title}</option>)}
        </select>
      </label>
      {pending && <Notice>진술을 기다리고 있습니다…</Notice>}
      {error && <Notice error>{errors[error]}</Notice>}
      <Button type="submit" disabled={busy || (!question.trim() && !evidence)}>
        {pending?"답변 대기 중…":(error==="provider" || error==="timeout")?"기본 응답으로 진행":error?"다시 시도":evidence?"증거 제시하고 질문하기":"질문하기"}
      </Button>
    </form>
  </>;
}
