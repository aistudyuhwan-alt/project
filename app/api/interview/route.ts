import {createClient} from "@/lib/supabase/server";
import {verifiedUser} from "@/lib/supabase/auth";
import {galleryRpc,isId} from "@/lib/gallery";
import {disclosure,recallFor} from "@/lib/ai/recall";
import {publicHistory} from "@/lib/ai/testimony";
import {answerQuestion,providerMode} from "@/lib/ai";
import {dialoguePlan,relevantHistory} from "@/lib/ai/rules";
import {parseQuestion,validUsage,type Usage} from "@/lib/ai/contract";

function reply(status:number,code:string,usage?:Usage,confirmed?:{request:string;question:string;answer:string}){
  const headers=new Headers({"Cache-Control":"private, no-store","Vary":"Cookie"});
  if(status===429 && usage?.retryAfter) headers.set("Retry-After",String(usage.retryAfter));
  return Response.json({code,usage,confirmed},{status,headers});
}

type Args=Record<string,string|number|boolean|null>;
async function turn(user:string,action:string,args:Args){
  const {data,error}=await galleryRpc("trace_turn",user,{...args,p_action:action});
  if(error){
    const code=typeof error==="object" ? error.code : "";
    if(code==="42501") return reply(403,"unavailable");
    if(code==="22023") return reply(400,"invalid");
    return reply(503,"error");
  }
  if(!validUsage(data) || !("status" in data) || typeof data.status!=="string") return reply(503,"error");
  const {seconds,userLimit,userLeft,sessionLimit,sessionLeft,retryAfter,refreshAfter}=data;
  const usage={seconds,userLimit,userLeft,sessionLimit,sessionLeft,retryAfter,refreshAfter};
  switch(data.status){
    case "rate_limit": case "session_limit": case "busy": return reply(429,data.status,usage);
    case "stale": return reply(409,"stale",usage);
    case "ai":
      // trace_interview switches the status to script for unlocked testimony.
      // Never echo the model candidate on overrides, duplicates or failed writes.
      if(action==="finish" && args.p_mode==="ai" && args.p_evidence===null &&
         typeof args.p_request==="string" && typeof args.p_question==="string" && typeof args.p_reply==="string")
        return reply(200,"ok",usage,{request:args.p_request,question:args.p_question,answer:args.p_reply});
      return reply(200,"ok",usage);
    case "duplicate": case "mock": case "script": case "fallback":
      if(action!=="reserve" || data.status!=="fallback") return reply(200,"ok",usage);
      return {status:"fallback",usage};
    case "reserved": return {status:"reserved",usage};
    case "status": return reply(200,"status",usage);
    case "failed": return reply(503,"provider",usage);
    default: return reply(503,"error");
  }
}

export async function GET(req:Request){
  const session=new URL(req.url).searchParams.get("session");
  if(!session || !isId(session)) return reply(400,"invalid");
  try{
    const user=await verifiedUser(await createClient());
    if(!user) return reply(401,"login");
    const status=await turn(user.id,"status",{p_session:session});
    return status instanceof Response ? status : reply(503,"error");
  }catch{return reply(503,"error");}
}

async function readBody(req:Request){
  if(!req.body) return null;
  const reader=req.body.getReader();
  const decoder=new TextDecoder("utf-8",{fatal:true});
  let bytes=0,body="";
  try{
    while(true){
      const chunk=await reader.read();
      if(chunk.done) break;
      bytes+=chunk.value.byteLength;
      if(bytes>4096){void reader.cancel().catch(()=>{});return reply(413,"invalid");}
      body+=decoder.decode(chunk.value,{stream:true});
    }
    return parseQuestion(JSON.parse(body+decoder.decode()));
  }catch{return null;}
}

export async function POST(req:Request){
  if(req.headers.get("x-trace-interview")!=="1" ||
     (req.headers.has("sec-fetch-site") && req.headers.get("sec-fetch-site")!=="same-origin"))
    return reply(403,"unavailable");
  if(req.headers.get("content-type")?.split(";")[0].trim().toLowerCase()!=="application/json")
    return reply(415,"invalid");
  if(Number(req.headers.get("content-length"))>4096) return reply(413,"invalid");
  const input=await readBody(req);
  if(input instanceof Response) return input;
  if(!input) return reply(400,"invalid");
  const {session,suspect,evidence,request,question}=input;
  const args={p_session:session,p_request:request,p_suspect:suspect,p_question:question,p_evidence:evidence};
  try{
    const db=await createClient();
    const user=await verifiedUser(db);
    if(!user) return reply(401,"login");
    const initial=dialoguePlan(suspect,question,[],!!evidence);
    if(!initial) return reply(400,"invalid");
    const started=performance.now();
    const reservation=await turn(user.id,"reserve",args);
    if(reservation instanceof Response) return reservation;

    // The reservation is committed. No database connection is held during inference.
    const {data,error}=await db.from("interrogations").select("id,role,content,request_id,presented_id,response_mode")
      .eq("session_id",session).eq("suspect_id",suspect).order("id",{ascending:false}).limit(120).abortSignal(AbortSignal.timeout(5000));
    if(error || !data || performance.now()-started>12000){
      await turn(user.id,"fail",args);
      return reply(503,"error",reservation.usage);
    }
    const memory=disclosure(initial,data);
    // Drop retracted statements and exclude evidence follow-ups from public prompts.
    const window=memory ? data.slice(0,memory.index) : data;
    const history=publicHistory(window,text=>{
      const prior=dialoguePlan(suspect,text,[],false);
      return !prior || prior.blocked || !!recallFor(prior,text,data,memory);
    });
    const recent=history.map(pair=>pair.question);
    const plan=dialoguePlan(suspect,question,recent,!!evidence)!;
    // A session has at most 60 turns. Use the entire scoped record for proof,
    // but only the short public history for ordinary model conversation.
    const recall=evidence ? null : recallFor(plan,question,data,memory);
    const scripted=!!evidence || (plan.blocked && !recall);
    const response=scripted || reservation.status==="fallback" || providerMode()==="incomplete"
      ? {reply:recall?.fact ?? plan.variants[0],mode:scripted || recall?"script":"fallback"}
      : await answerQuestion(plan,question,relevantHistory(suspect,plan.topic,history),23000-(performance.now()-started),recall);
    if(!response || response==="timeout"){
      const failed=await turn(user.id,"fail",args);
      if(response==="timeout" && failed instanceof Response && failed.status===503)
        return reply(503,"timeout",reservation.usage);
      return failed instanceof Response ? failed : reply(503,"error");
    }
    const saved=await turn(user.id,"finish",{...args,p_reply:response.reply,p_mode:response.mode,
      p_after:data[0]?.id ?? 0,p_recall:!memory && plan.recall});
    return saved instanceof Response ? saved : reply(503,"error");
  }catch{return reply(503,"error");}
}
