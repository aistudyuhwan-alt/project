# TRACE 데이터베이스 운영 가이드

[마이그레이션](../supabase/migrations/20261215000100_trace_game.sql) · [격리 테스트](../supabase/tests/permissions.mjs)

현재 프로젝트에는 기본 스키마, [미술관 사건 함수](../supabase/migrations/20261215000200_gallery.sql), [사건과 회차 관리](../supabase/migrations/20261215000300_case_sessions.sql), [조사 대상과 증거 수집](../supabase/migrations/20261215000400_investigation.sql), [심문 기록](../supabase/migrations/20261215000500_interviews.sql), [노트 및 진행 기록](../supabase/migrations/20261215000600_notes_progress.sql), [완료 회차 결과](../supabase/migrations/20261215000700_report.sql), [단계별 힌트](../supabase/migrations/20261215000800_hints.sql), [서술형 채점](../supabase/migrations/20261215000900_verdict.sql), [Storage 정책](../supabase/migrations/20261215001000_storage.sql), [개인 기록](../supabase/migrations/20261216000100_my_records.sql), [심문 한도](../supabase/migrations/20261217000100_interview_limits.sql)를 사용한다. [버킷 운영 가이드](storage.md)를 참고한다. 새 환경에서는 열두 파일을 번호순으로 한 번씩 실행하고 [시드](../supabase/seeds/last_exhibition.sql)를 등록한다.

## 관계와 제약

| 부모 | 자식 | 규칙 |
| --- | --- | --- |
| auth.users | profiles, game_sessions | 프로필은 사용자당 최대 하나, 세션은 여러 개다. 계정 삭제 시 플레이 데이터까지 연쇄 삭제된다. |
| cases | locations, suspects, game_sessions | 사건의 각 버전은 별도 UUID다. slug별 공개 버전은 최대 하나다. 세션의 case_id가 버전을 고정한다. |
| locations | private.evidence_catalog | 장소와 조사 행동 키의 조합당 증거 하나다. requires_id는 같은 사건의 선행 증거다. |
| cases | private.case_secrets | 버전당 정답 한 세트다. 범인, 동기, 수법, 핵심 증거, 타임라인, 힌트, 배점과 전체 해설을 보관한다. |
| suspects | private.suspect_secrets | 용의자별 비밀과 공개에 필요한 증거를 분리한다. 해금 증거가 NULL이면 심문 문맥에 주지 않는다. |
| game_sessions | discovered_evidence, interrogations | 발견한 증거만 복사한다. 대화는 용의자별로 id 순으로 읽는다. 사건 ID를 포함하는 복합 FK로 다른 사건과의 연결을 막는다. |
| game_sessions | detective_notes, submissions | 시작 시 빈 노트 한 개를 만든다. 제출은 회차당 최대 한 개다. 선택한 증거는 해당 회차의 발견 기록을 참조한다. |

닉네임은 동명이인을 허용한다. 프로필은 로그인한 사용자가 처음 닉네임을 정할 때 nickname만 INSERT한다. 이후 nickname만 UPDATE한다. 진행 중인 회차는 여러 개 유지할 수 있다. 사건 목록의 이어하기는 가장 최근에 시작한 진행 중 회차를 열고 내 기록에서는 개별 회차를 선택한다. 모든 시각은 timestamptz다.

게시한 버전의 내용은 운영자가 직접 덮어쓰지 않고 새 버전으로 복제한다. 발행 전 필수 데이터, 증거 선행 조건의 순환 여부, 해결 가능성을 확인한다. 이전 버전을 비공개로 돌리면 기존 기록은 유지되지만 그 버전의 소개·장소·용의자는 읽을 수 없으므로 진행 중인 세션을 먼저 확인한다. 버전 동결과 순환 검사는 운영 절차다.

## 역할별 권한표

표에서 없음은 테이블 직접 접근 권한이 없다는 뜻이다. 모든 애플리케이션 테이블에 RLS를 켜고 기존 기본 권한을 회수한 뒤 허용한 작업만 부여한다. PUBLIC에는 접근 권한을 부여하지 않는다.

| 객체 | anon | authenticated | service_role |
| --- | --- | --- | --- |
| profiles | 없음 | 본인 조회, nickname만 생성·수정 | 없음 |
| cases | 없음 | 공개 버전 조회 | 없음 |
| locations, suspects | 없음 | 공개 사건에 속하는 행 조회 | 없음 |
| game_sessions | 없음 | 본인 조회 | 없음 |
| discovered_evidence, interrogations | 없음 | 본인 회차 조회 | 없음 |
| detective_notes | 없음 | 본인 조회만 | 없음 |
| submissions | 없음 | 완료된 본인 회차 조회 | 없음 |
| private.evidence_catalog, private.case_secrets, private.suspect_secrets | 없음 | 없음 | 없음 |
| trace_my_records | 없음 | 본인 기록 조회 | 없음 |
| trace_save_note | 없음 | 본인 진행 회차만 실행 | 없음 |
| private.ai_usage_events 및 trace_interview | 없음 | 없음 | 직접 접근 없음 |
| 그 외 public.trace_* 함수 12개 | 없음 | 없음 | EXECUTE만 |

운영자 postgres가 사건 원본과 정답을 관리한다. 앱에 운영자 접속 정보를 넣지 않는다. service_role은 Supabase에서 강력한 역할이므로 다른 테이블까지 안전하다고 가정하지 않는다. 이 SQL은 위 객체의 권한만 제어하며 기존 private 스키마의 USAGE 및 CREATE 권한도 회수한다.

## 개인 노트와 진행 현황

사용자 인증으로 trace_save_note에 회차 ID, 마지막으로 읽은 revision과 본문을 보낸다. 함수는 소유권과 진행 상태를 확인하고 버전이 맞으면 본문과 saved_at을 갱신한다. 충돌 시 현재 저장본을 반환한다. 노트 본문을 직접 UPDATE할 수 없다.

서버는 trace_progress로 회차별 방문 장소와 사용한 힌트 단계를 중복 없이 기록한다. 발견한 증거가 있는 장소도 방문으로 집계한다. 증거는 discovered_evidence에서, 심문한 용의자는 interrogations의 사용자 질문에서 집계한다. 기존에 기록하지 않은 방문과 힌트 사용은 소급할 수 없다.

## 단계별 힌트

trace_progress는 마지막 전시의 밤 1판에서 다음 단계와 비용만 미리 반환한다. 확인 후 회차 잠금 안에서 발견한 증거를 다시 검사하고 used_hints와 hint_history를 함께 기록한다. 단계 번호가 키다. text는 최초 공개 문구, at은 서버 시각, cost는 최종 제출 시 차감할 배점이다. 이전 기록은 시각 미상과 0점으로 이관한다. 재조회는 저장된 문구를 사용한다.

trace_finish는 회차를 잠근 뒤 최초 제출에 한해 동기와 수법의 사실별 점수와 힌트 비용을 grading에 확정한다. 점수의 하한은 0점이다. 기존 객관식 결과는 grading이 NULL이며 재채점하지 않는다.

## 서버 전용 호출 계약

1. Next.js 서버에서 기존 lib/supabase/server.ts의 사용자 클라이언트로 auth.getUser()를 호출한다. 오류, 사용자 없음, 익명 가입 사용자는 거부한다. p_user는 검증한 user.id에서만 생성한다. 요청 본문의 사용자 ID, 역할, 점수, AI 답변은 받지 않는다.
2. 입력의 UUID·길이·허용된 행동과 요청 빈도를 검사한다. 사용자 세션으로 소유한 진행 중 회차와 대상 사건을 확인한다. 별도 서버 전용 모듈에서 쿠키와 세션을 공유하지 않는 클라이언트를 만든다. 함수 이름이나 인자 객체를 통째로 전달받는 범용 프록시를 만들지 않는다.
3. 아래 함수들은 PostgREST가 설정하는 role이 service_role인지 검사한다. SECURITY DEFINER와 빈 search_path, 스키마 한정 이름을 사용한다. 회차 관련 함수는 소유자와 진행 상태를 다시 확인하고 해당 세션 행을 잠근다. 서버 키 자체가 유출되면 p_user를 위조할 수 있으므로 로그와 브라우저에 절대 포함하지 않는다.

| RPC | p_user 외 인자 | 결과 및 처리 |
| --- | --- | --- |
| trace_begin | p_case, p_previous | 시작 화면을 열었을 때의 가장 최근 회차 ID를 사용한다. 첫 요청이면 null이다. 같은 사용자의 동일 사건과 시작 기준에 대해 한 번만 생성한다. |
| trace_start | p_case | 이전 버전 호환용으로 진행 중인 회차가 있으면 이어서 연다. |
| trace_gallery | p_session, p_action 및 대상 | 진술 및 완료한 본인 회차 해설을 제공한다. 기존 inspect 분기는 앱에서 사용하지 않는다. |
| trace_scene | p_session, p_location, p_target | 장소와 대상을 모두 비우면 현재 공개 가능한 조사 대상과 수집 기록만 읽는다. 둘을 지정하면 회차 잠금 후 발견 조건을 재검사하고 해당 대상만 수집한다. 중복 요청은 기존 기록을 반환한다. |
| trace_discover | p_session, p_location, p_action | 검증된 현장 행동으로 선행 증거를 확인한다. 최초 발견 시 true, 중복·조건 불충족 시 false다. 전체 원본을 반환하지 않는다. |
| trace_context | p_session, p_suspect | 해금된 대상의 문맥 또는 null을 서버에서만 사용한다. 원문을 API 응답·로그에 넣지 않는다. |
| trace_turn | p_action, p_session, p_suspect, 요청 ID, 증거, 질문 및 표현 정보 | 서버가 확정한 진술을 우선하고 질문과 응답을 중복 없이 저장한다. [연결 가이드](interview.md) 참고. |
| trace_dialogue | p_session, p_suspect, p_question, p_answer | 서버가 생성하고 길이·내용·허용 사실을 검증한 답변과 질문만 한 쌍으로 기록한다. |
| trace_evidence_image | p_session, p_evidence | 소유자의 발견 기록과 비공개 버킷 확인 후 서버에 경로만 반환한다. |
| trace_finish | p_session, p_suspect, p_motive, p_method, p_evidence | 발견한 증거 한 건과 동기 및 수법을 각각 500자까지 받는다. 제출과 완료를 같은 트랜잭션에서 처리한다. 재요청에는 확정 점수를 반환한다. |

호출 예시다. 서버 전용 모듈에만 둔다. validatedCaseId는 서버가 형식과 공개 상태를 검사한 사건 UUID다.

```ts
import "server-only";
import { createClient as createServerApi } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";

export async function startGame(validatedCaseId: string, previous: string | null) {
  const session = await createClient();
  const { data: { user }, error } = await session.auth.getUser();
  if (error || !user || user.is_anonymous) throw new Error("로그인이 필요합니다.");
  const api = createServerApi(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!,
    { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } },
  );
  const result = await api.rpc("trace_begin", {
    p_previous: previous,
    p_user: user.id,
    p_case: validatedCaseId,
  });
  if (result.error || !result.data) throw new Error("수사를 시작하지 못했습니다.");
  return result.data;
}
```

결과 화면에서는 소유자와 완료 상태를 재검사하는 서버 전용 trace_report로 정답, 제출 내용, 항목별 점수, 타임라인, 핵심 증거와 인물별 해설을 조회한다.

## Dashboard 적용 순서

1. 개발용 프로젝트에서 백업과 기존 객체를 확인한다. SQL Editor에서 아래 사전 조회를 실행한다. 같은 이름의 테이블이나 함수, 다른 서비스가 사용하는 private 객체가 있으면 충돌 여부와 기존 권한을 먼저 검토한다.
   ```sql
   select schemaname, tablename from pg_tables where schemaname in ('public','private');
   select routine_schema, routine_name from information_schema.routines
   where routine_schema='private' or (routine_schema='public' and routine_name like 'trace_%');
   ```
2. [Data API 설정](https://supabase.com/dashboard/project/_/integrations/data_api/settings)에서 public은 노출하고 private은 Exposed schemas 및 추가 검색 경로에서 제외한다. 앱에서는 Data API를 사용한다. 신규 테이블 자동 공개 설정을 끄는 경우 다른 서비스 영향도 확인한다. Auth의 익명 로그인을 비활성화한다. Supabase 익명 가입 계정도 authenticated 역할을 받을 수 있다.
3. SQL Editor에서 postgres로 마이그레이션 파일 전체를 한 번 실행한다. BEGIN부터 COMMIT까지 포함한다. CLI로 배포할 프로젝트는 SQL Editor 실행 대신 CLI 마이그레이션으로 통일한다. 수동 적용은 CLI 적용 이력에 자동 기록되지 않는다.
4. 아래 조회에서 13개 테이블의 rowsecurity가 모두 true이고 trace_save_note와 trace_my_records의 실행 권한은 false, true, false이고 trace_interview는 모두 false, 나머지 12개 함수는 false, false, true인지 확인한다.
   ```sql
   select schemaname,tablename,rowsecurity from pg_tables
   where schemaname in ('public','private') order by 1,2;
   select proname, has_function_privilege('anon',oid,'execute') as anon,
          has_function_privilege('authenticated',oid,'execute') as authenticated,
          has_function_privilege('service_role',oid,'execute') as server
   from pg_proc where pronamespace='public'::regnamespace and proname like 'trace_%';
   ```
5. 운영자 경로에서 별도 사건 시드를 비공개 상태로 등록하고 검수 후 공개한다. 실제 키는 Next.js의 .env.local 또는 배포 환경에 설정한다. [인증 설정](auth.md)도 확인한다.
6. 테스트 계정 두 개와 비로그인 클라이언트로 실제 Data API의 읽기·쓰기 차단, 서버 RPC 실행과 본인 기록 확인을 재검증한다. SQL Editor의 postgres 조회만으로 RLS를 판단하지 않는다.

## 타입 생성과 검증

실제 원격 스키마 타입은 아직 생성하지 않았다. app/play/mock.ts는 UI 예시이며 DB 타입으로 사용하지 않는다. 적용 후 Dashboard에서 TypeScript 타입을 내려받거나 아래 PowerShell 명령으로 public 스키마만 생성한다. CLI에 로그인 가능한 프로젝트 권한이 필요하다.

```powershell
npx supabase@2 login
$types = npx supabase@2 gen types typescript --project-id "PROJECT_REF" --schema public
if ($LASTEXITCODE -eq 0 -and $types) {
  $types | Set-Content -Encoding utf8 lib/supabase/database.types.ts
}
```

생성 후 두 초기화 함수에 Database 제네릭을 적용한다. 함수 타입이 생성되어도 실행 권한은 GRANT로 결정된다. private 타입이나 실제 정답을 클라이언트 코드에 복사하지 않는다.

로컬 검증은 아래와 같이 임시 폴더의 PGlite를 사용한다. 프로젝트 의존성을 바꾸지 않는다. auth.users, auth.uid(), DB 역할을 흉내 낸 새 메모리 DB에 실제 마이그레이션을 실행한다. Supabase의 실제 JWT 검증, API 게이트웨이, Dashboard 설정은 테스트 범위 밖이다.

```powershell
npm install --prefix "$env:TEMP/trace-pg-1215" --ignore-scripts --no-audit --no-fund @electric-sql/pglite
node supabase/tests/permissions.mjs "$env:TEMP/trace-pg-1215"
```

참조 문서는 [Data API 보안](https://supabase.com/docs/guides/api/securing-your-api), [데이터베이스 함수](https://supabase.com/docs/guides/database/functions), [타입 생성](https://supabase.com/docs/guides/api/rest/generating-types)이다.

## 개인 기록

trace_my_records는 SECURITY INVOKER로 현재 인증 사용자의 auth.uid()와 RLS를 함께 적용한다. 진행 및 완료 목록은 각각 5건씩 반환한다. 통계는 전체 완료 회차와 고유 case_id 수를 구분하고 실제 제출 점수의 평균과 최댓값을 계산한다. 평균은 소수점 한 자리로 반올림한다.

최초 장소 방문, 증거 수집, 심문, 노트 변경, 새 힌트 사용 및 완료 시각을 기록한다. 조회만으로 순서를 바꾸지 않는다. 이전 기록은 기존 타임스탬프 중 가장 최근 값으로 채우며 과거 장소 방문 시각은 복원할 수 없다.
