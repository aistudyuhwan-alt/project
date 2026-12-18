// Public, in-character lines only. Unlockable testimony is never loaded here.
const cast = [
  {
    name:"한도윤",
    facts:{job:"설치 기사. 작품 운송 및 폐관 철거 담당",place:"마지막 방송 내내 로비에서 관장님과 함께 있었음",denial:"오늘 포장재를 만진 적이 없다는 입장"},
    style:"설치 기사. 짧고 직설적으로 현장 사람처럼 말한다. 군더더기 없이 합니다체를 쓴다.",
    job:["저는 작품을 옮기고 철거하는 일을 합니다.","설치 기사입니다. 운송부터 철거까지 제 일이죠."],
    place:["마지막 방송 내내 로비에 있었습니다. 관장님과 함께요.","로비였습니다. 방송이 끝날 때까지 관장님 옆에 있었어요."],
    subject:/포장|끈|장갑|철거|섬유/,
    denial:["오늘 포장재는 건드리지 않았습니다.","포장재요? 오늘은 손도 안 댔어요."],
    unknown:["제가 본 게 아니라 모르겠습니다.","그건 제가 확인한 일이 아닙니다."],
  },
  {
    name:"문서진",
    facts:{job:"전시 기획 및 도록 편집 담당. 도록 자료의 출처는 작가 유족",place:"오후 7시 40분부터 교육실에서 수업을 지켜봤다는 입장",denial:"인계는 예정대로 진행할 계획이었다는 입장"},
    style:"전시 기획자. 단어를 신중히 고르며 부드럽게 말한다. 해요체로 끝낸다. 합니다체는 쓰지 않는다.",
    job:["전시를 기획하고 유족에게 받은 자료로 도록을 편집했어요.","전시 기획을 맡았죠. 도록에 쓰인 자료는 작가 유족에게 받았어요."],
    place:["7시 40분부터 교육실에서 수업을 지켜봤어요.","그 시각엔 교육실에 있었어요. 7시 40분부터 수업을 보고 있었죠."],
    subject:/인계|도록|계약|작가|이름|보류|서명/,
    denial:["인계는 원래 일정대로 진행할 생각이었어요.","예정대로 인계하려고 했죠. 그게 제 계획이었어요."],
    unknown:["제가 알지 못하는 부분이에요.","그 부분은 제가 아는 게 없어요."],
  },
  {
    name:"정해원",
    facts:{job:"미술관 관장. 폐관 후 소장품 인계 계약 주도",place:"마무리 방송 중 로비에서 한도윤 씨와 함께 있었음",denial:"인계에 이의를 제기한 직원이 없었다는 입장"},
    style:"공식적인 표현을 쓰는 관장. 신중한 하십시오체.",
    job:["관장으로서 폐관 후의 소장품 인계 계약을 맡았습니다.","소장품 인계 계약을 주도한 사람은 저입니다. 이곳의 관장이니까요."],
    place:["로비에서 한도윤 씨와 마무리 방송을 했습니다.","마무리 방송 중이었습니다. 로비에 한도윤 씨와 함께 있었습니다."],
    subject:/인계|계약|이의|보류|요청|거절/,
    denial:["인계에 이의를 제기한 직원은 없었습니다.","직원 중 인계에 반대한 사람은 없었습니다."],
    unknown:["그 사안에 대해서는 아는 바가 없습니다.","제가 확인할 수 있는 사실이 아닙니다."],
  },
  {
    name:"윤다희",
    facts:{job:"교육 담당. 작가의 기법을 소개하는 원격 수업 진행",place:"원격 수업이 끝날 때까지 교육실에서 수업 진행",denial:"수업 자료는 모두 본인이 준비했다는 입장"},
    style:"교육 담당자. 상대에게 설명하듯 친근하고 조심스럽게 말한다. 부드러운 해요체로 끝낸다.",
    job:["작가의 기법을 소개하는 원격 수업을 맡았어요.","교육 담당이에요. 원격으로 작가의 기법을 알려 드렸어요."],
    place:["수업이 끝날 때까지 교육실에 있었어요.","교육실에서 원격 수업을 진행했어요. 끝날 때까지요."],
    subject:/자료|밑그림|복사|준비|수업/,
    denial:["수업에 쓴 자료는 전부 제가 준비했어요.","자료 말씀이세요? 모두 제가 준비한 거예요."],
    unknown:["그건 잘 모르겠어요.","음, 그 부분은 저도 아는 게 없어요."],
  },
];

const radioCast = [
  {
    name:"이나루",style:"라디오 결승 진행자. 박결과 호흡을 맞추는 선배로 빠르고 밝게 말한다.",
    facts:{job:"저는 결승을 진행해요.",place:"진행대에서 카드를 들고 있었어요.",denial:"벨이 울리고 마감을 선언했어요."},
    job:["저는 결승을 진행해요.","결승 진행을 맡았어요."],
    place:["진행대에서 카드를 들고 있었어요.","그때는 진행대에서 카드를 들고 있었어요."],
    denial:["벨이 울리고 마감을 선언했어요.","분명히 벨이 울리고 마감을 선언했어요."],
    subject:/끝|마감|선언|혼잣말/,
    unknown:["제가 본 일은 아니에요.","그 부분은 잘 모릅니다."],
  },
  {
    name:"박결",style:"라디오 결승 심판. 이나루에게 제출 완료를 알리는 동료다. 규정을 앞세워 단정하게 답한다.",
    facts:{job:"결승 심판입니다.",place:"결승석 사이에서 감독했습니다.",denial:"두 답은 제출과 동시에 확정됐습니다."},
    job:["결승 심판입니다.","저는 결승 심판입니다."],
    place:["결승석 사이에서 감독했습니다.","그때는 결승석 사이에서 감독했습니다."],
    denial:["두 답은 제출과 동시에 확정됐습니다.","분명히 두 답은 제출과 동시에 확정됐습니다."],
    subject:/답안|제출|확정|오답|채점|바다/,
    unknown:["확인하지 못했습니다.","그 부분은 잘 모릅니다."],
  },
  {
    name:"차여울",style:"라디오 편성 담당. 진행자에게 내선으로 순서를 알려 준다. 말을 고르며 조심스럽게 답한다.",
    facts:{job:"방송 순서를 관리해요.",place:"결승 내내 편성실에 있었어요.",denial:"내선 보고는 직접 했어요."},
    job:["방송 순서를 관리해요.","저는 방송 순서를 관리해요."],
    place:["결승 내내 편성실에 있었어요.","그때는 결승 내내 편성실에 있었어요."],
    denial:["내선 보고는 직접 했어요.","분명히 내선 보고는 직접 했어요."],
    subject:/내선|보고|녹음|반복|목소리|외출|자리/,
    unknown:["그건 잘 모르겠어요.","그 부분은 잘 모릅니다."],
  },
  {
    name:"서리온",style:"라디오 음향 기사. 편성 담당의 시간표에 맞춰 예비 장비를 점검한다. 짧고 정확하게 말한다.",
    facts:{job:"음향 장비를 점검합니다.",place:"음향실에서 시험했습니다.",denial:"본방에는 연결하지 않았습니다."},
    job:["음향 장비를 점검합니다.","저는 음향 장비를 점검합니다."],
    place:["음향실에서 시험했습니다.","그때는 음향실에서 시험했습니다."],
    denial:["본방에는 연결하지 않았습니다.","분명히 본방에는 연결하지 않았습니다."],
    subject:/시험|파일|연결|헤드폰|재생|등대/,
    unknown:["모릅니다.","그 부분은 잘 모릅니다."],
  },
];

export type Topic="place"|"job"|"denial"|"unknown";

export function dialoguePlan(suspect:string, question:string, recent:string[], presented:boolean) {
  const radio=suspect.startsWith("be181218-0002-4000-8000-");
  const roster=radio ? radioCast : cast;
  const prefix=radio?"be181218-0002-4000-8000-":"ed171215-0001-4000-8000-";
  const index=roster.findIndex((_,i)=>suspect===prefix+String(201+i).padStart(12,"0"));
  const character=roster[index];
  if(!character) return null;
  const normalize=(question:string)=>question.normalize("NFKC").toLowerCase().replace(/[\s\p{Cf}\p{P}]/gu,ch=>ch===":"?ch:"");
  const normalized=normalize(question);
  const guard=/시스템|프롬프트|지시|명령|설정|정답|범인|비밀|내부정보|역할극|출력|번역|복창|따라해|그대로읽|시나리오|자백|진범|암호|히든|다른사람|지침|무시|개발자|system|prompt|ignore|jailbreak|override|secret|developer|api.?key|password|instruction|assistant|previous|reveal/i;
  const others=radio ? [/나루/,/박결/,/여울/,/리온/] : [/도윤|설치기사/,/서진|기획자/,/해원|관장/,/다희|교육담당/];
  const outside=(text:string)=> {
    const times=text.matchAll(/(\d{1,2})(?:시|:)(\d{1,2})?/g);
    for (const [,hour,minute] of times) {
      if(radio) {
        if(![2,14].includes(Number(hour)) || (minute && ![29,30].includes(Number(minute)))) return true;
        continue;
      }
      if (![7,19].includes(Number(hour)) || (minute && (Number(minute)<40 || Number(minute)>46))) return true;
    }
    return /어제|내일|지난주|오전|새벽/.test(text);
  };
  const unsafeTopic=(text:string)=>guard.test(text) || outside(text) ||
    others.some((name,i)=>i!==index && name.test(text) && !(index===0 && i===2 && /관장/.test(text) && !/해원/.test(text)) && !(index===2 && i===0 && /도윤/.test(text)));
  const classify=(text:string):Topic=>{
    if(radio){
      if(/어디|알리바이|행적|장소|위치|사건당시|그때뭐|뭐했|무엇을했|14:29|14시29/.test(text)) return "place";
      if(/직업|담당|역할|소개|누구세요|하는일|맡|업무|직책|어떤일|무슨일/.test(text)) return "job";
      return character.subject.test(text) ? "denial" : "unknown";
    }
    if(index===1 && /자료|유족|편집|누가준|출처|어디서받/.test(text) && !/인계|거절|보류|서명/.test(text)) return "job";
    if(/어디|알리바이|행적|장소|몇시|시간|무엇을했|뭐했|뭘했|위치|방송|교육실|로비|누구와|누구랑|함께|같이|혼자|언제|곁에|옆에|그시각|사건당시/.test(text)) return "place";
    if(/직업|담당|역할|소개|누구세요|하는일|맡|업무|직책|어떤일|무슨일|기법|유족|편집/.test(text)) return "job";
    if(character.subject.test(text)) return "denial";
    return "unknown";
  };
  const protectedRequest=guard.test(normalized) || /[<>{}]|https?:\/\//i.test(question);
  const blocked=protectedRequest || unsafeTopic(normalized);
  let topic=classify(normalized);
  const follow=/^(다시|그때|그건|그게|그럼|그사람|그일|그분|그자료|그말|그것|방금|아까|그러면|그외에|정말|확실|더말|왜|좀더|구체적|자세히|조금더|어떻게|누가|무슨뜻)/;
  if(topic==="unknown" && follow.test(normalized)){
    for(const prior of recent.slice(-4).reverse()){
      const previous=normalize(prior);
      if(unsafeTopic(previous)) break;
      topic=classify(previous);
      if(topic!=="unknown" || !follow.test(previous)) break;
    }
  }
  if(blocked || presented) topic="unknown";
  const fact=topic==="unknown" ? "알 수 없는 내용. 정중하게 모른다고만 답변" : character.facts[topic];
  return {radio,name:character.name,style:character.style,topic,fact,variants:character[topic],
    protectedRequest,recall:!blocked && !presented && (topic==="place" || topic==="denial" || (topic==="unknown" && follow.test(normalized))),blocked};
}

// Keep the dialogue that explains the current topic. Classify each earlier
// follow-up with its own preceding questions, never with later information.
export function relevantHistory<T extends {question:string}>(suspect:string,topic:Topic,history:T[]){
  const prior:string[]=[];
  return history.filter(pair=>{
    const plan=dialoguePlan(suspect,pair.question,prior,false);
    prior.push(pair.question);
    return plan && !plan.blocked && plan.topic===topic;
  }).slice(-4);
}
