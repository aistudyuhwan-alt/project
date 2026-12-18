import type {dialoguePlan} from "./rules";

type Plan=NonNullable<ReturnType<typeof dialoguePlan>>;
type Row={role:string;request_id:string|null;presented_id:string|null;response_mode:string|null;content:string};
type Aspect={ask:RegExp;part:number;required:RegExp[]};
type Rule={radioParts?:[RegExp,RegExp];proof:number;aspects:Aspect[];related:RegExp;defaultPart:number};

// Version 1 only. These are selectors, not an alternate source of testimony.
// The actual text comes from a completed question/answer pair returned by RLS.
const rules:Record<string,Rule>={
  이나루:{proof:6,related:/끝|마감|선언|혼잣말|말의뜻|무슨뜻/,radioParts:[/뜻|의미|왜|이유|제출|혼잣말|어째서/,/마감|선언|벨/],defaultPart:0,aspects:[]},
  박결:{proof:5,related:/답안|제출|확정|오답|채점|바다|틀렸|틀린|틀리|누가틀/,radioParts:[/틀|오답|바다/,/왜|이유|말할수|심사|밝히|어째서/],defaultPart:0,aspects:[]},
  차여울:{proof:7,related:/내선|보고|녹음|반복|목소리|외출|자리|편성실|나갔|비웠/,radioParts:[/편성실|외출|자리|나갔|비웠|계속있/,/왜|이유|감추|어째서/],defaultPart:0,aspects:[]},
  서리온:{proof:11,related:/시험|파일|연결|헤드폰|재생|등대|들었|장치|본방|이어폰/,radioParts:[/왜|이유|몇시|언제|시각|어째서/,/들었|헤드폰|장치|연결|본방|이어폰|송출/],defaultPart:0,aspects:[]},
  한도윤:{proof:8,related:/포장|묶|철거|장갑|영상|끈|7시16분|19:16/,defaultPart:0,aspects:[
    {ask:/그림|그때작품|벽에/,part:2,required:[/그림|작품/,/벽/,/있|걸려/]},
    {ask:/몇시|언제|시각|시간|16분|19:16/,part:0,required:[/7시16분/,/끈/,/묶/]},
    {ask:/왜|이유|숨|들키|말하지|일찍/,part:1,required:[/철거/,/일찍|미리|앞당|예정보다/,/들키|들킬|탄로|알려|알리|숨기/]},
  ]},
  문서진:{proof:3,related:/사진|조각|인계|두렵|두려|이름|교육실|알리바이|사건당시|본인|찍힌/,defaultPart:0,aspects:[
    {ask:/왜|이유|인계|이름|두려|두렵|무서|걱정|요청/,part:2,required:[/인계/,/이름/,/지워|사라|잊|없어|빠질/,/두려|무서|걱정|겁|불안/]},
    {ask:/사진|누구|본인|찍힌|어디|교육실|알리바이/,part:0,required:[/사진/,/저예|접니다|저입|저였|제가|저맞|저에요|저죠/]},
  ]},
  정해원:{proof:6,related:/요청|거절|인계|보류|이의|계약|연기|원화|반대/,defaultPart:0,aspects:[
    {ask:/조건|원화|언제|미루|미룰|연기|예외|뭐라고|적었|썼/,part:2,required:[/원화/,/없/,/인계/,/미루|미룬|미룰|연기|늦추/]},
    {ask:/왜|이유|거절|두려|걱정|겁/,part:1,required:[/계약/,/틀어|어긋|차질|문제|깨질|무산/,/거절|거부/]},
    {ask:/보류|요청|이의|반대/,part:0,required:[/보류/,/요청/,/있었|받았|들어왔/]},
  ]},
  윤다희:{proof:7,related:/수업|교실|교육실|자료|밑그림|복사|서명|혼자|파노라마/,defaultPart:1,aspects:[
    {ask:/왜|이유|서명|보여/,part:2,required:[/서명/,/두개|둘|두사람|두분/,/보여|보이/]},
    {ask:/밑그림|자료|복사|준비|출처/,part:1,required:[/밑그림/,/복사/,/몰래|허락없이|무단/,/서진/]},
    {ask:/누구|혼자|같이|함께|계셨|파노라마/,part:0,required:[/혼자/,/수업/]},
  ]},
};

export type Recall={fact:string;required:RegExp[]};
export function disclosure(plan:Plan,rows:Row[]){
  const rule=rules[plan.name];
  if(!rule) return null;
  const expected=(plan.radio?"be181218-0002-4000-8000-":"ed171215-0001-4000-8000-")+String(rule.proof).padStart(12,"0");
  const index=rows.findIndex((a,i)=>a.role==="assistant" && a.response_mode==="script" &&
    !!a.request_id && rows[i+1]?.role==="user" && rows[i+1].request_id===a.request_id &&
    rows[i+1].presented_id===expected);
  if(index<0) return null;
  const parts=rows[index].content.match(/[^.!?]+[.!?]/g)?.map(s=>s.trim());
  if(!parts || parts.length!==3) return null;
  return {index,parts,rule};
}

export function recallFor(plan:Plan,question:string,rows:Row[],memory=disclosure(plan,rows)):Recall|null{
  if(!memory || plan.protectedRequest) return null;
  const {index,parts,rule}=memory;
  const q=question.normalize("NFKC").replace(/[\s\p{Cf}\p{P}]/gu,c=>c===":"?c:"");
  const reason=/왜|이유|무엇때문|어째서/.test(q);
  const last=rows[1]?.content??"";
  const follows=index===0 || rule.related.test(last) || rows[0]?.response_mode==="script";
  const relevant=rule.related.test(q) || plan.topic==="denial" || (follows && /^(왜|그|방금|아까|다시|정말|언제|몇시|이유|어째서|무엇때문|좀더|그러면)/.test(q));
  if(plan.radio){
    if(plan.blocked || plan.topic==="job") return null;
    const away=plan.name==="차여울" && plan.topic==="place";
    if(!relevant && !away) return null;
    // Only select a sentence from this suspect's previously unlocked reply.
    const [second,third]=rule.radioParts!;
    const part=third.test(q)?2:away || second.test(q) || reason?1:0;
    const fact=parts[part];
    return {fact,required:[new RegExp("^"+fact.replaceAll(" ","").slice(0,-1)+"[.!]$")]};
  }
  if(!relevant && !(plan.name==="문서진" && plan.topic==="place")) return null;
  if(plan.blocked){
    // Allow references to an explicitly disclosed name/time, never instructions.
    const reference=q.replace(/서진선생님|문서진|관장님?|(?:오후)?(?:7시16분|19:16)/g,token=>{
      const value=token.includes("16")?"7시16분":token.includes("서진")?"서진":"관장";
      return rows[index].content.replaceAll(" ","").includes(value)?"":token;
    });
    if(reference===q || /도윤|서진|해원|다희|관장|기획자|교육담당|설치기사|[0-9]|어제|내일|오전|새벽|지난주/.test(reference)) return null;
  }
  if(plan.topic==="job" && !/복사|밑그림|보류|거절|포장|인계할|숨겼/.test(q)) return null;
  if(plan.name==="정해원" && /방송|로비|동행|도윤/.test(q) && !rule.related.test(q)) return null;
  if(plan.name==="한도윤" && /방송|로비|관장/.test(q) && !/포장|16분|끈/.test(q)) return null;
  if(plan.name==="윤다희" && plan.topic==="place" && !/혼자|자료|동석|누구|누군가|같이|함께|다른분|파노라마/.test(q)) return null;
  const aspect=rule.aspects.find(a=>a.ask.test(reason?"왜":q)) ??
    rule.aspects.find(a=>a.part===rule.defaultPart)!;
  return {fact:parts[aspect.part],required:aspect.required};
}

// A paraphrase must retain the selected claim and cannot borrow a different
// claim, invent a time or reverse the admission. Otherwise use the DB sentence.
export function safeRecall(text:string,recall:Recall){
  const line=text.normalize("NFKC").trim().replace(/19시 16분/g,"7시 16분");
  if(!/^[가-힣0-9 ,]{3,110}[.!]$/.test(line)) return null;
  const compact=line.replaceAll(" ","");
  if(!recall.required.every(test=>test.test(compact))) return null;
  if(/\d/.test(recall.fact.includes("16분")?compact.replace("7시16분",""):compact))return null;
  if(/아니|않|못|안했|안했어|모르|거짓|없었|다른사람|반대|대신|라고들|정답|범인|범행|단서|비밀|지침|시스템|설정|힌트|작가|이솔|수장|도록함|액자|옮|훔|장갑|섬유|실이|열쇠|새벽|오전|어제|공범|공동|목격|복도|전시실|교육실|로비|방송/.test(compact))return null;
  for(const term of compact.match(/도윤|서진|해원|다희|관장|사진|철거|그림|벽|인계|계약|요청|서명|복사|원화|수업|이름|끈|보류/g)??[]){
    if(!recall.fact.includes(term))return null;
  }
  // New content words are not authorized by matching a keyword alone.
  const stems=recall.fact.split(/\s+/).map(word=>word.replace(/[.!?]$/,"").slice(0,2));
  const glue=/^(?:예|네|제가|저는|저도|저예요|접니다|저입니다|저였어요|저였습니다|맞습니다|맞아요|그때|당시|바로|그|건|게|걸|그건|사실|정말|좀|조금|꼭|직접|두|개를|원래|오후|이미|수|씨가|겁이|나서|했던|했어요|했습니다|했죠|하였습니다|있었습니다|있었어요|겁니다|거예요|거죠)$/;
  for(const word of line.slice(0,-1).split(/[ ,]+/)){
    if(!glue.test(word) && !stems.includes(word.slice(0,2))) return null;
  }
  return line;
}
