export const questionLimit=500;
export type Usage={
  seconds:number; userLimit:number; userLeft:number;
  sessionLimit:number; sessionLeft:number; refreshAfter:number; retryAfter:number;
};

export function validUsage(value:unknown):value is Usage {
  if(!value || typeof value!=="object") return false;
  const v=value as Usage;
  return [v.seconds,v.userLimit,v.userLeft,v.sessionLimit,v.sessionLeft,v.refreshAfter,v.retryAfter]
    .every(n=>Number.isSafeInteger(n) && n>=0) &&
    v.seconds>0 && v.userLimit>0 && v.sessionLimit>0 &&
    v.userLeft<=v.userLimit && v.sessionLeft<=v.sessionLimit;
}

export function parseQuestion(value:unknown){
  if(!value || typeof value!=="object" || Array.isArray(value)) return null;
  const {session,suspect,request,evidence,question}=value as Record<string,unknown>;
  const id=(v:unknown):v is string=>typeof v==="string" &&
    /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/.test(v);
  if(Object.keys(value).length!==5 || !id(session) || !id(suspect) || !id(request) ||
    (evidence!==null && !id(evidence)) || typeof question!=="string" ||
    question.length>questionLimit || /[\p{Cc}\p{Cs}]/u.test(question.replace(/[\n\r\t]/g,""))) return null;
  const text=question.trim() || (evidence ? "이 증거에 대해 설명해 주세요." : "");
  return text ? {session,suspect,request,evidence,question:text} : null;
}
