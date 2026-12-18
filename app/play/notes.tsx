"use client";

import {useEffect,useReducer,useRef,useState} from "react";
import {createClient} from "@/lib/supabase/client";
import {initialNote,transition,validNote,type Note} from "./note-state";
import {Button,Notice} from "../ui";

const channelName = (id:string) => "trace:note:"+id;
const warning = "아직 서버에 저장되지 않은 추리 노트가 있습니다. 이 페이지를 떠날까요?";

function useLeaveWarning(dirty:boolean) {
  useEffect(()=>{
    if(!dirty) return;
    function unload(event:BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue=true;
    }
    function click(event:MouseEvent) {
      if(event.button!==0 || event.metaKey || event.ctrlKey || event.shiftKey ||
         !(event.target instanceof Element)) return;
      const link=event.target.closest("a[href],button.logout");
      if(!link || link.getAttribute("target")==="_blank") return;
      if(!window.confirm(warning)) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function traverse(event:Event) {
      const nav=event as Event & {navigationType:string;destination:{sameDocument:boolean}};
      if(nav.navigationType==="traverse" && nav.destination.sameDocument &&
          event.cancelable && !window.confirm(warning)) event.preventDefault();
    }
    const navigation=(window as Window & {navigation?:EventTarget}).navigation;
    navigation?.addEventListener("navigate",traverse);
    window.addEventListener("beforeunload",unload);
    document.addEventListener("click",click,true);
    return ()=>{
      navigation?.removeEventListener("navigate",traverse);
      window.removeEventListener("beforeunload",unload);
      document.removeEventListener("click",click,true);
    };
  },[dirty]);
}

export function useNotes(id:string,initial:Note) {
  const [editor,dispatch]=useReducer(transition,initial,initialNote);
  const [composing,setComposing]=useState(false);
  const channel=useRef<BroadcastChannel|null>(null);
  const sending=useRef(false);
  const dirty=editor.state!=="clean";
  useLeaveWarning(dirty);

  useEffect(()=>{
    if(!sending.current) dispatch({type:"received",note:initial});
  },[initial]);

  useEffect(()=>{
    const db=createClient();
    let alive=true;
    const updates=typeof BroadcastChannel==="undefined" ? null : new BroadcastChannel(channelName(id));
    channel.current=updates;
    async function refresh() {
      if(sending.current) return;
      const {data}=await db.from("detective_notes").select("body,revision,saved_at")
        .eq("session_id",id).single();
      if(alive && !sending.current && validNote(data)) dispatch({type:"received",note:data});
    }
    if(updates) updates.onmessage=refresh;
    window.addEventListener("focus",refresh);
    window.addEventListener("pageshow",refresh);
    void refresh();
    return ()=>{
      alive=false;
      updates?.close();
      channel.current=null;
      window.removeEventListener("focus",refresh);
      window.removeEventListener("pageshow",refresh);
    };
  },[id]);

  useEffect(()=>{
    if(editor.state!=="waiting" || composing) return;
    const timer=setTimeout(async ()=>{
      if(sending.current) return;
      sending.current=true;
      dispatch({type:"save"});
      try {
        const {data,error}=await createClient().rpc("trace_save_note",{
          p_session:id,p_revision:editor.base.revision,p_body:editor.draft,
        }).abortSignal(AbortSignal.timeout(12000));
        if(error || !validNote(data)) throw Error("Save failed");
        dispatch({type:"response",note:data,sent:editor.draft});
        if(data.body===editor.draft) channel.current?.postMessage(data.revision);
      } catch {
        dispatch({type:"failed"});
      } finally {
        sending.current=false;
      }
    },800);
    return ()=>clearTimeout(timer);
  },[id,editor,composing]);
  return {editor,dirty,dispatch,setComposing};
}

export function Notebook({notes,disabled}:{notes:ReturnType<typeof useNotes>;disabled:boolean}) {
  const {editor:{draft,state,base},dispatch,setComposing}=notes;
  const status = {waiting:"저장 대기 중",saving:"저장 중…",failed:"저장 실패",
    conflict:"편집 충돌",clean:base.saved_at || base.body ? "저장 완료" : "작성 전"};
  return <section className="notebook stack">
    <label>추리 노트
      <textarea rows={6} maxLength={2000} value={draft} disabled={disabled}
        placeholder="의심스러운 진술이나 단서를 적어 두세요."
        onCompositionStart={()=>setComposing(true)} onCompositionEnd={()=>setComposing(false)}
        onChange={event=>dispatch({type:"edit",text:event.target.value})}/>
    </label>
    <div className="row between"><span role="status" data-status={state}>{status[state]}</span>
      <span>{draft.length} / 2,000</span></div>
    {base.saved_at && <p>마지막 저장 · <time dateTime={base.saved_at}>
      {new Date(base.saved_at).toLocaleString("ko-KR",{timeZone:"Asia/Seoul",hour12:false})}
    </time> (한국 시간)</p>}
    {state==="failed" && <>
      <Notice error>초안이 이 화면에 남아 있습니다. 연결 상태를 확인한 후 다시 시도하세요.</Notice>
      <Button onClick={()=>dispatch({type:"retry"})}>저장 재시도</Button>
    </>}
    {state==="conflict" && <>
      <Notice error>다른 탭에서 노트가 변경돼 자동 저장을 멈췄습니다. 위 초안과 서버 내용을 비교하세요.</Notice>
      <div className="clue"><strong>서버에 저장된 노트</strong>
        <p className="whitespace-pre-wrap">{base.body || "(빈 노트)"}</p></div>
      <Button onClick={()=>dispatch({type:"retry"})}>현재 초안으로 저장</Button>
      <Button className="secondary" onClick={()=>dispatch({type:"accept"})}>서버 내용으로 교체</Button>
    </>}
  </section>;
}
