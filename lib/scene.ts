import "server-only";
import { galleryRpc, isId } from "./gallery";

const labels: Record<string, string[]> = {
  "be181218-0002-4000-8000-000000000101": ["시계 옆 출력지 읽기","조작 순서 대조","조작대의 확인 영수증 펼치기"],
  "be181218-0002-4000-8000-000000000102": ["진행대 규정집 펼치기","결승석 채점지 대조","홀 전경 돌려보기"],
  "be181218-0002-4000-8000-000000000103": ["내선의 재생 표시 확인","근무철 펼치기","책상 위 메모 대조"],
  "be181218-0002-4000-8000-000000000104": ["평면도와 출입 명단 확인","재생기 마지막 작업 확인","작업 영상과 시험표 대조"],
  "ed171215-0001-4000-8000-000000000101": ["전시 기록 확인", "벽 아래 바닥 살피기", "맞은편 조각 확대하기"],
  "ed171215-0001-4000-8000-000000000102": ["안내 데스크 살피기", "방송 모니터 재생", "결재 서류 확인"],
  "ed171215-0001-4000-8000-000000000103": ["원격 수업 기록 확인", "수업 준비 과정 살피기", "작업대의 종이 펼치기"],
  "ed171215-0001-4000-8000-000000000104": ["반출 대기품 대조", "보관 통로 살피기", "가구 안쪽 확인"],
};

export type Clue = { evidence_id: string; title: string; description: string; discovered_at: string };
export type Target = { token: string; location: string; label: string; evidence: Clue | null };

function parseTarget(value: unknown): Target {
  if (!value || typeof value !== "object") throw Error("Invalid target");
  const {token, location, action, evidence} = value as Record<string,unknown>;
  if (typeof token !== "string" || !isId(token) || typeof location !== "string" ||
      !isId(location) || typeof action !== "string" || !/^inspect_[123]$/.test(action)) {
    throw Error("Invalid target fields");
  }
  const label = labels[location]?.[Number(action.slice(-1))-1];
  if (!label) throw Error("Unknown action");
  if (evidence === null) return {token,location,label,evidence:null};
  if (!evidence || typeof evidence !== "object") throw Error("Invalid evidence");
  const {evidence_id,title,description,discovered_at} = evidence as Record<string,unknown>;
  if (typeof evidence_id !== "string" || !isId(evidence_id) || typeof title !== "string" ||
      typeof description !== "string" || typeof discovered_at !== "string" ||
      !Number.isFinite(Date.parse(discovered_at))) throw Error("Invalid snapshot");
  return {token,location,label,evidence:{evidence_id,title,description,discovered_at}};
}

export async function getScene(user:string, session:string, location:string|null=null, token:string|null=null) {
  try {
    const {data,error} = await galleryRpc("trace_scene",user,{
      p_session:session,p_location:location,p_target:token,
    });
    if (error || !Array.isArray(data?.targets) || typeof data.collected !== "boolean") return null;
    const targets:Target[] = data.targets.map(parseTarget);
    if (targets.length<4 || targets.length>12 || new Set(targets.map(t=>t.token)).size!==targets.length) return null;
    return {targets, collected:data.collected as boolean};
  } catch {
    return null;
  }
}
