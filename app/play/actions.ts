"use server";

import {revalidatePath} from "next/cache";
import {redirect} from "next/navigation";
import {requireUser} from "@/lib/supabase/auth";
import {findCase,supported} from "@/lib/cases";
import {galleryRpc,gallerySession,isId} from "@/lib/gallery";
import {progressFor} from "@/lib/progress";
import {getScene} from "@/lib/scene";


const failure = "처리하지 못했습니다. 회차 상태와 서버 설정을 확인해 주세요.";

export async function startGame(caseId:string, previous:string|null) {
  if (!isId(caseId) || (previous!==null && !isId(previous))) redirect("/cases");
  const user = await requireUser("/cases/"+caseId);
  const {item,failed} = await findCase(caseId);
  if (failed || !item || !supported(item)) {
    redirect("/cases/"+caseId+"?error=unavailable");
  }
  const {data,error} = await galleryRpc("trace_begin",user.id,{p_case:item.id,p_previous:previous});
  if (error || typeof data!=="string" || !isId(data)) redirect("/cases/"+item.slug+"?error=start");
  revalidatePath("/cases","layout");
  revalidatePath("/mypage");
  revalidatePath("/");
  redirect("/play/"+data);
}

export async function inspectTarget(id:string,location:string,token:string) {
  if (![id,location,token].every(v=>typeof v==="string" && isId(v))) return null;
  const run = await gallerySession(id);
  if (!run || run.status!=="active") return null;
  const scene = await getScene(run.user.id,id,location,token);
  if (!scene?.targets.some(t=>t.location===location && t.token===token && t.evidence)) return null;
  revalidatePath("/play/"+id);
  return {collected:scene.collected};
}

export async function visitLocation(id:string,location:string) {
  if (![id,location].every(v=>typeof v==="string" && isId(v))) return null;
  const run=await gallerySession(id);
  if(!run || run.status!=="active") return null;
  const result=await progressFor(run.user.id,id,location);
  return result?.progress.places ?? null;
}

export async function investigate(_: string, form: FormData) {
  const get = (name:string) => {
    const values=form.getAll(name);
    return values.length===1 && typeof values[0]==="string" ? values[0].trim() : "";
  };
  const id = get("session");
  const session = await gallerySession(id);
  if (session?.problem) return session.problem;
  if (session?.status==="completed" && get("action")==="finish") redirect("/results/"+id);
  if (!session || session.status!=="active") return failure;
  const {user} = session;
  const action = get("action");
  const target = get("target");
  const evidence = get("evidence");
  const args: Record<string,string|number> = {p_session:id};
  if (action==="finish") {
    const motive=get("motive"), method=get("method");
    if(!isId(target) || !isId(evidence) || get("confirmed")!=="yes")
      return "범인과 수집한 핵심 증거를 선택하고 제출을 확인해 주세요.";
    if(![motive,method].every(v=>v.length<=500 && /[가-힣A-Za-z0-9]/.test(v) && !v.includes("\0")))
      return "동기와 수법을 각각 500자 이내의 문장으로 작성해 주세요.";
    const {data,error} = await galleryRpc("trace_finish",user.id,{
      ...args,p_suspect:target,p_motive:motive,p_method:method,p_evidence:evidence,
    });
    if (error || !Number.isInteger(data) || data<0 || data>100) {
      // A concurrent submission or a lost response may have completed this session.
      const latest=await gallerySession(id);
      if (latest?.status==="completed") redirect("/results/"+id);
      return "제출을 확인하지 못했습니다. 선택한 증거와 연결 상태를 확인하고 다시 제출해 주세요.";
    }
    revalidatePath("/play/"+id);
    revalidatePath("/cases","layout");
    revalidatePath("/");
    revalidatePath("/mypage");
    redirect("/results/"+id);
  }
  if (action!=="hint" || get("confirmHint")!=="yes" || !/^[123]$/.test(get("step"))) return "힌트 단계를 확인해 주세요.";
  const result = await progressFor(user.id,id,null,Number(get("step")));
  if(!result) return "힌트를 불러오지 못했습니다. 다시 시도해 주세요.";
  revalidatePath("/play/"+id);
  return result.hint ? "" : "지금은 이 단계의 힌트를 제공할 수 없습니다.";
}
