import "server-only";
import {isId} from "@/lib/gallery";

type RecordItem={id:string;title:string|null;at:string};
export type HistoryData={
  activeCount:number; activePage:number; completedPage:number; size:number;
  stats:{games:number;cases:number;average:number|null;best:number|null};
  active:(RecordItem & {evidence:number})[];
  completed:(RecordItem & {score:number|null;hints:number})[];
};

const count=(n:number)=>Number.isSafeInteger(n) && n>=0;
const score=(n:number|null)=>n!==null && Number.isFinite(n) && n>=0 && n<=100;
const valid=(item:RecordItem)=>item && typeof item.id==="string" && isId(item.id) &&
  (item.title===null || typeof item.title==="string") && typeof item.at==="string" && Number.isFinite(Date.parse(item.at));

export function isHistory(data:unknown):data is HistoryData{
  if(!data || typeof data!=="object") return false;
  const v=data as HistoryData;
  const s=v.stats;
  return !!s && count(s.games) && count(s.cases) && s.cases<=s.games &&
    (s.average===null || score(s.average)) && (s.best===null || score(s.best)) &&
    count(v.activeCount) && [v.size,v.activePage,v.completedPage].every(n=>count(n) && n>0) &&
    Array.isArray(v.active) && v.active.length<=v.size && v.active.every(r=>valid(r) && count(r.evidence)) &&
    Array.isArray(v.completed) && v.completed.length<=v.size &&
    v.completed.every(r=>valid(r) && count(r.hints) && (r.score===null || score(r.score)));
}

export function pageNumber(value:string|string[]|undefined){
  return typeof value==="string" && /^[1-9]\d{0,8}$/.test(value) ? Number(value) : 1;
}
