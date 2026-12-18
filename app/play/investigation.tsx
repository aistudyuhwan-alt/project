"use client";

import {useRef,useState} from "react";
import {inspectTarget} from "./actions";
import type {Target} from "@/lib/scene";
import {Button,Icon,Notice} from "../ui";

type Props = {
  id:string; location:string; targets:Target[]; busy:boolean;
  setScanning:(flag:boolean)=>void;
};

export function Investigation({id,location,targets,busy,setScanning}:Props) {
  const [result,setResult] = useState<{token:string;fresh:boolean} | null>(null);
  const [retry,setRetry] = useState<string | null>(null);
  const [pending,setPending] = useState(false);
  const inFlight = useRef(false);
  const current = targets.filter(t=>t.location===location);
  const found = current.filter(t=>t.evidence);
  const visible = current.filter(t=>!t.evidence);
  const clue = found.find(t=>t.token===result?.token)?.evidence;

  async function inspect(token:string) {
    if (inFlight.current || busy) return;
    inFlight.current = true;
    setScanning(true);
    setPending(true);
    setRetry(null);
    setResult(null);
    try {
      const response = await inspectTarget(id,location,token);
      if (response === null) setRetry(token);
      else setResult({token,fresh:response.collected});
    } catch {
      setRetry(token);
    } finally {
      inFlight.current=false;
      setScanning(false);
      setPending(false);
    }
  }

  return <>
    <div className="row between"><h3>조사 대상</h3><span className="badge">{found.length} / 3</span></div>
    {!retry && visible.map(t=><Button key={t.token} disabled={busy || pending} onClick={()=>inspect(t.token)}>
      <Icon name="search"/>{pending ? "조사 중…" : t.label}
    </Button>)}
    {retry && <div className="stack">
      <Notice error>조사 결과를 확인하지 못했습니다. 연결 상태를 확인한 뒤 다시 시도하세요.</Notice>
      <Button className="secondary" disabled={busy} onClick={()=>inspect(retry)}>같은 대상 다시 조사</Button>
    </div>}
    {clue && <div className="clue discovery" role="status" aria-live="polite">
      <small>{result?.fresh ? "새 증거 발견" : "수집한 증거"}</small>
      <h3>{clue.title}</h3><p>{clue.description}</p>
    </div>}
    {found.length===3 && <Notice>이 장소의 조사를 마쳤습니다.</Notice>}
    {found.map(t=><button key={t.token} disabled={busy} className="checkedTarget"
      aria-pressed={result?.token===t.token} onClick={()=>{setRetry(null);setResult({token:t.token,fresh:false})}}>
      <span>✓ 조사 완료</span>{t.label}<Icon name="note" size={16}/>
    </button>)}
  </>;
}
