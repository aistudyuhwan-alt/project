import "server-only";
import {galleryRpc,isId} from "@/lib/gallery";

type Entry={text:string; at:string|null; cost:number};
function validEntry(value:unknown):value is Entry {
  if(!value || typeof value!=="object") return false;
  const row=value as Entry;
  return typeof row.text==="string" && !!row.text.trim() && row.text.length<=500 &&
    (row.at===null || (typeof row.at==="string" && Number.isFinite(Date.parse(row.at)))) &&
    Number.isInteger(row.cost) && row.cost>=0 && row.cost<=100;
}

export type Progress={history:Record<number,Entry>; next:number|null; cost:number|null;evidence:number;places:string[];suspects:string[];hints:number[]};

export async function progressFor(user:string,id:string,location:string|null=null,step:number|null=null) {
  const {data,error}=await galleryRpc("trace_progress",user,{
    p_session:id,p_location:location,p_hint:step,
  });
  if(error || !data || !Number.isInteger(data.evidence) || data.evidence<0 ||
     ![data.places,data.suspects].every(list=>Array.isArray(list) &&
       list.every(v=>typeof v==="string" && isId(v))) ||
     !Array.isArray(data.hints) || !data.hints.every((n:unknown)=>n===1 || n===2 || n===3)) return null;
  const {history,next,cost}=data;
  if(!history || typeof history!=="object" || Array.isArray(history) ||
    Object.keys(history).length!==data.hints.length ||
    !data.hints.every((n:number)=>validEntry(history[n])) ||
    (next===null ? cost!==null : ![1,2,3].includes(next) || data.hints.includes(next) ||
      !Number.isInteger(cost) || cost<0 || cost>100)) return null;
  const progress:Progress={history,next,cost,evidence:data.evidence,places:data.places,suspects:data.suspects,hints:data.hints};
  return {progress,hint:typeof data.hint==="string"?data.hint:null};
}
