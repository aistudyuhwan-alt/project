import "server-only";
import {compatible} from "./compatible";
import {safeRecall,type Recall} from "./recall";
import {gemini} from "./gemini";
import {demo} from "./mock";
import type {dialoguePlan} from "./rules";
import {safeLine,redact,type Pair} from "./testimony";

function isGeminiSelected() {
  return process.env.AI_PROVIDER==="google" ||
    (!process.env.AI_PROVIDER && !!process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim());
}

export function providerMode() {
  if (isGeminiSelected()) return process.env.GOOGLE_GENERATIVE_AI_API_KEY?.trim() ? "gemini" : "incomplete";
  if (!process.env.AI_PROVIDER || process.env.AI_PROVIDER==="mock") return "mock";
  if (process.env.AI_PROVIDER==="openai-compatible" && process.env.AI_API_KEY &&
      process.env.AI_MODEL && process.env.AI_BASE_URL) return "configured";
  return "incomplete";
}

export async function answerQuestion(plan:NonNullable<ReturnType<typeof dialoguePlan>>,question:string,history:Pair[],budgetMs:number,recall:Recall|null=null) {
  const mode=providerMode();
  if (recall && mode!=="gemini") return {reply:recall.fact,mode:"script"};
  if (mode==="incomplete") return null;
  if (mode==="gemini") {
    const signal=AbortSignal.timeout(Math.max(1,Math.min(16000,Math.floor(budgetMs))));
    try {
      const {name,style,fact}=plan;
      if(recall){
        const raw=await gemini.generate({name,style,fact:"이미 인정한 사실을 번복하지 말고 한 문장으로만 바꿔 답한다. "+recall.fact,question:redact(question),history:[]},signal);
        const reply=safeRecall(raw,recall);
        return reply ? {reply,mode:"ai"} : {reply:recall.fact,mode:"script"};
      }
      const raw=await gemini.generate({name,style,fact,question:redact(question),history},signal);
      const reply=safeLine(raw,plan,reason=>{
        if(process.env.NODE_ENV==="development") console.info("Gemini fallback",raw ? reason : "empty_or_incomplete");
        return null;
      });
      return reply ? {reply,mode:"ai"} : {reply:plan.variants[0],mode:"fallback"};
    } catch {
      if(process.env.NODE_ENV==="development") console.info("Gemini fallback",signal.aborted ? "timeout" : "provider");
      if(recall) return {reply:recall.fact,mode:"script"};
      return signal.aborted ? "timeout" : null;
    }
  }
  const input={variants:plan.variants,style:plan.style,followUp:history.length>0};
  const provider=mode==="mock" ? demo : compatible(
    process.env.AI_BASE_URL!, process.env.AI_MODEL!, process.env.AI_API_KEY!,
  );
  try {
    const pick=await provider.choose(input,AbortSignal.timeout(10000));
    if (!Number.isInteger(pick) || !input.variants[pick] || input.variants[pick].length>600) return null;
    return {reply:input.variants[pick],mode:mode==="mock" ? "mock" : "ai"};
  } catch {
    // No request, provider output, headers or credentials in application logs.
    return null;
  }
}
