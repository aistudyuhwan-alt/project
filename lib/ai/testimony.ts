import type {dialoguePlan} from "./rules";

type Plan=NonNullable<ReturnType<typeof dialoguePlan>>;
export type Pair={question:string;answer:string};
type Row={role:string;content:string;request_id:string|null;presented_id:string|null;response_mode:string|null};

// Only complete, non-scripted exchanges in chronological order. Never include
// evidence presentation, unlock text, legacy unclassified answers or identifiers.
export function publicHistory(newestFirst:Row[],blocked:(text:string)=>boolean){
  const pairs:Pair[]=[];
  for(const answer of newestFirst.slice(0,8).reverse()){
    if(answer.role!=="assistant" || !answer.request_id ||
      !["mock","ai","fallback"].includes(answer.response_mode??"")) continue;
    const q=newestFirst.find(r=>r.role==="user" && r.request_id===answer.request_id);
    if(!q || q.presented_id || blocked(q.content)) continue;
    pairs.push({question:redact(q.content).slice(0,200),answer:answer.content.slice(0,240)});
  }
  return pairs.slice(-4);
}

export function redact(text:string){
  return text.replace(/[\p{Cf}]/gu,"").replace(/https?:\/\/\S+|\S+@\S+|[a-z0-9_-]{20,}|(?:\d[-. ]?){8,}/gi,"[생략]");
}

// No secret values or solution text needed. Reject unsupported details, role
// changes, new numbers, and claims inconsistent with the current public stance.
const restricted=/오직|오로지|유일|무조건|에만사용|용도로만|에만썼|분명히봤|저지른|빼돌|도둑|가져갔|가져간|저질|공모|절취|훔친|배후|배치도|반출|사라지게|창고|서원|용의|공동작|범인|정답|단서|증거|비밀|자백|범행|훔|절도|숨기|숨겼|몰래|거짓|실토|범죄|공범|용의자|진실은|시스템|지침|프롬프트|설정|역할극|출력|암호|비밀번호|요청서|거절|보류|연기|늦추|막으|미루|미뤄|반사|사진|영상|명찰|복사|밑그림|서명|공동|표기|이름|장갑|섬유|끈|포장작업|액자|원화|도록함|수장|뒤칸|뒷칸|바퀴|쪽지|이동식|전시실|복도|출입|카메라|경비|열쇠|전화|메시지|문자|목격|알려드릴수없|단계|힌트/;
const concepts=/도윤|서진|해원|다희|관장|로비|교육실|방송|원격|수업|자료|유족|작가|도록|편집|기획|운송|철거|설치|계약|인계|포장|작품|폐관|소장품|직원|기법/g;
type Rejection="format"|"restricted"|"time"|"context"|"unknown"|"contradiction"|"missing_fact";
export function safeLine(raw:string,plan:Plan,reject:(reason:Rejection)=>null=()=>null){
  if(plan.blocked || raw.length>512) return reject("format");
  let line=raw.normalize("NFKC").trim();
  if(plan.radio){
    // Allow conversational framing and equivalent endings, never extra claims.
    const core=(value:string)=>value.replace(/^(?:(?:네|제가|저는|그때는|당시|분명히|사실)[, ]+)+/,"")
      .replace(/(?:했습니다|했어요|했죠)[.!]$/,"했다")
      .replace(/(?:있었어요|있었습니다|있었죠)[.!]$/,"있었다")
      .replace(/(?:합니다|해요|하죠)[.!]$/,"한다").replaceAll(" ","");
    return /^[가-힣 ,]+[.!]$/.test(line) && plan.variants.some(v=>core(v)===core(line))
      ? line : reject("context");
  }
  // Normalize typography only. Never extract a safe-looking substring.
  line=line.replace(/^“([^“”]+)”$/u,"$1").replace(/^"([^"]+)"$/u,"$1")
    .trim().replace(/([.?!…])\s+/gu,"$1 ");
  if(/(?:요|죠|니다|십시오)$/.test(line)) line+=".";
  if(plan.style.includes("해요체")){
    // Keep factual content intact when prior formal exchanges influence tone.
    line=line.replace(/했습니다(?=[.!?])/g,"했어요")
      .replace(/(있|없|었|봤|였|았|셨|줬)습니다(?=[.!?])/g,"$1어요")
      .replace(/합니다(?=[.!?])/g,"해요")
      .replace(/([가-힣])입니다(?=[.!?])/g,(_,last:string)=>last+((last.charCodeAt(0)-0xac00)%28 ? "이에요":"예요"));
  }
  if(plan.fact.includes("7시 40분")) line=line.replace(/19:40(?!\d)|19시\s*40분|일곱\s*시\s*사십\s*분/g,"7시 40분");
  if(line.length<4 || line.length>220 ||
    !/^[가-힣0-9 ,.?!…~]+[.?!…]$/.test(line)) return reject("format");
  const compact=line.replace(/[^가-힣0-9]/g,"");
  if(restricted.test(compact)) return reject("restricted");
  // Match actual time expressions, not the 시 in 전시 and 분 in 유족분.
  if(/\d/.test(compact.replace(/7시40분/g,"")) ||
     (/7시40분/.test(compact) && !plan.fact.includes("7시 40분")) ||
     /(?:한|두|세|네|다섯|여섯|일곱|여덟|아홉|열|열한|열두|[일이삼사오육칠팔구십])시|[일이삼사오육칠팔구]?십[일이삼사오육칠팔구]?분|새벽|어제|내일|오전|이솔/.test(compact)) return reject("time");
  for(const term of compact.match(concepts)??[]){
    if(!plan.fact.includes(term) && !plan.style.includes(term)) return reject("context");
  }
  if(plan.topic==="unknown"){
    // Unanswerable questions may only elicit uncertainty, never a new lead.
    if(!/모르|모릅|몰라|아는게없|알지못|알수없|아는바가없|잘몰|아는건없|확인하지못/.test(compact)) return reject("unknown");
    const extra=compact.replace(/그|이|저|제|부분|일|사안|점|질문|말씀|관해|대해서|대해|관련|확인|죄송|미안|글쎄|아쉽|유감|정말|잘|전혀|정확|자세|아무|직접|알|아는|바|건|게|것|수|드릴|드리|있|없|어렵|못|지|모르|모릅|몰라|겠|습니다|입니다|합니다|네요|니다|어요|아요|에요|예요|요|군요|는데|만|고|한|히|은|는|이|가|을|를|에|도|로|서|다|하|만|라|네|음/g,"");
    return extra ? reject("unknown") : line;
  }
  if(/(했|있었|말씀드린|맞|사실)(던)?(것|게|거)?(이|은)?(아니|않)|때문|덕분|탓에|부탁|받은지시|증언|협박|목적|받지않|하지않았/.test(compact) && plan.topic!=="denial") return reject("contradiction");
  if(plan.topic==="place"){
    const room=plan.fact.includes("로비")?"로비":"교육실";
    const companion=plan.name==="한도윤"?"관장":plan.name==="정해원"?"도윤":null;
    if(!compact.includes(room) && !(companion && compact.includes(companion)) &&
      !(plan.fact.includes("7시") && compact.includes("7시40분"))) return reject("missing_fact");
    if(/아니|않|없|못|혼자|누군가|다른분|사람들|등장|마주쳤|만났|발견|찾았|보았|봤습니다만|나왔|떠났|나갔|비웠|잠시|들렀|갔다|이동|옮|모르/.test(compact)) return reject("contradiction");
  }
  if(plan.topic==="job" && (!/설치|운송|철거|작품|기획|편집|유족|도록|관장|인계|계약|교육|원격|수업|기법/.test(compact) ||
    /안했|않았|아니었|모르|옮겼|옮긴/.test(compact))) return reject("contradiction");
  if(plan.topic==="denial"){
    const assertions:Record<string,RegExp>={
      한도윤:/포장.*(않|없|안댔|안했|안건드)/,
      문서진:/예정대로|계획대로|일정대로/,
      정해원:/(이의|반대).*(없|않)/,
      윤다희:/(제가|직접|저혼자).*준비/,
    };
    if(!assertions[plan.name]?.test(compact)) return reject("contradiction");
  }
  return line;
}
