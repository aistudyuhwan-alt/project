<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Supabase 테이블 생성 및 접근 규칙

- 모든 애플리케이션 테이블에 RLS를 활성화한다. 새 테이블과 기존 테이블 모두 권한과 정책을 점검하고 변경 사항은 같은 마이그레이션에 기록한다.
- GRANT와 RLS는 별개의 보안 계층이다. PUBLIC, anon 및 접근이 불필요한 역할의 권한은 명시적으로 REVOKE한다. anon과 authenticated에 CRUD를 일괄 부여하지 않는다. 필요한 테이블·열·작업에만 GRANT한다.
- 비로그인 사용자는 게임 데이터에 접근할 수 없다. authenticated는 공개된 사건 정보와 본인 소유의 플레이 데이터만 조회한다. RLS의 USING과 WITH CHECK로 소유권과 상태를 검사하며 닉네임과 노트 등 허용한 열에만 직접 쓰기를 허용한다.
- 일반 사용자는 사건 원본, 정답, 해설, 점수, 완료 상태, 발견 증거, AI 답변을 직접 생성하거나 변경할 수 없다. 정답과 숨겨진 설정은 Data API에서 제외한 private 스키마에 둔다. 프런트엔드에서 열을 숨기는 방식은 보안으로 인정하지 않는다.
- 일반 요청은 사용자 세션을 사용한다. 서버 전용 작업은 검증된 사용자와 회차를 확인한 뒤 허용된 경로로만 실행한다. 서버 키는 브라우저에 노출하지 않는다. RPC 실행 권한을 제한하고 SECURITY DEFINER에는 안전한 search_path와 명시적 권한 검사를 적용한다.
- 변경 후 anon 및 서로 다른 두 계정으로 무단 조회·변경 차단과 허용한 동작을 검증한다.
