# TRACE 이메일 인증 설정

## 먼저 확인할 항목

2026-12-15 공개 설정 조회 기준 이메일 가입이 허용되고 자동 확인은 꺼져 있었다. 비로그인 profiles 조회는 PGRST205를 반환했다. 이 응답만으로 원격 테이블의 존재 여부를 단정할 수 없으므로 SQL Editor에서 아래 조회를 먼저 실행한다.

```sql
select to_regclass('public.profiles') as profiles;
```

- NULL이면 [DB 운영 가이드](database.md)에 따라 기존 객체 충돌을 확인하고 [게임 마이그레이션](../supabase/migrations/20261215000100_trace_game.sql)을 적용한다. 이미 적용된 DB에 전체 SQL을 다시 실행하지 않는다.
- 테이블이 있다면 Data API에 public이 포함되는지와 스키마 캐시를 점검한다. profiles.id의 기본값은 auth.uid()이고 인증된 사용자에게 본인 행 SELECT, nickname 열 INSERT·UPDATE만 허용한다. anon 권한을 열지 않는다.
- 회원가입 시 닉네임을 Auth 사용자 메타데이터에 기록한다. 이메일 인증 후 또는 로그인 시 본인 프로필이 없으면 생성한다. 생성 경쟁 시 기존 행을 다시 확인하며 기존 닉네임은 덮어쓰지 않는다. 별도 DB 트리거는 필요 없다. 프로필 장애가 있어도 인증된 계정은 유지된다. DB 설정을 마치고 내 기록에서 재시도할 수 있다.

## Supabase Dashboard

1. Authentication → Sign In / Providers에서 Email을 켜고 신규 가입을 허용한다. Confirm email을 켠다. 익명 로그인은 끈다. 앱의 가입 비밀번호 최소 길이는 8자다.
2. [Authentication → URL Configuration](https://supabase.com/dashboard/project/_/auth/url-configuration)에서 아래 값을 등록한다. 개발과 운영이 같은 프로젝트면 Site URL은 운영 주소를 사용하고 Redirect URLs에 두 콜백 주소를 각각 추가한다.

| 환경 | Site URL 및 서버 환경변수 SITE_URL | Redirect URLs |
| --- | --- | --- |
| 개발 | http://localhost:3000 | http://localhost:3000/auth/callback |
| 운영 예시 | https://game.example.com | https://game.example.com/auth/callback |

3. Email Templates의 Confirm signup 링크를 기본 `{{ .ConfirmationURL }}`로 유지한다. Supabase에서 인증 후 앱의 콜백으로 일회용 code를 전달하는 PKCE 흐름을 사용한다. token_hash를 직접 앱으로 보내는 템플릿은 이 구현과 호환되지 않는다. 실제 가입자에게 발송하려면 SMTP 발신 설정과 전송 한도도 확인한다.
4. 호스팅·CDN에서 /auth/callback의 쿼리, 인증 요청 본문, Cookie 및 Set-Cookie 헤더가 로그에 포함되지 않도록 제외한다. 개인화 응답을 공유 캐시하지 않는다.

## 로컬 및 배포 환경

프로젝트 루트 .env.local 또는 호스팅 환경에 NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SITE_URL을 설정하고 서버를 다시 시작한다. 개발 모드의 SITE_URL 기본값은 http://localhost:3000이다. 운영 빌드 실행 시 SITE_URL을 반드시 지정한다. 인증 경로에는 service_role 키가 필요 없다.

로그인 전 요청 경로는 허용 목록으로 검증한다. 가입 후 돌아갈 경로는 콜백 전용 HttpOnly 쿠키에 1시간 보관한다. 브라우저가 다르거나 인증 링크가 만료된 경우 자동 로그인이 안 될 수 있다. 이메일 확인이 끝났다면 로그인 폼에서 로그인한다. Proxy에서 getClaims로 쿠키를 갱신하며 보호 페이지와 사용자 작업은 getUser로 재검증한다. 로그아웃은 현재 브라우저 세션 대상이다.

## 실제 계정 검증 순서

1. 비로그인 상태에서 /cases/last-exhibition를 열고 로그인에서 회원가입으로 이동한다. 두 화면에서 next가 유지되는지 확인한다.
2. 본인 테스트 메일과 닉네임을 사용한다. 인증 전에는 인증 안내가 나오고 보호 페이지에 들어갈 수 없어야 한다.
3. 가입한 브라우저에서 인증 링크를 열고 원래 경로 복귀와 새로고침 후 로그인 유지를 확인한다.
4. /mypage에서 이메일과 닉네임을 확인한다. 로그아웃 후 재로그인하고 profiles에 같은 사용자 ID의 행이 하나만 있는지 확인한다.
5. 다른 계정의 프로필이 표시되지 않는지, 로그아웃 후 보호 경로가 다시 차단되는지 확인한다. 수사 기록은 사용자별로 구분한다. 다른 계정으로 같은 회차 URL을 열었을 때 없는 회차와 동일한 안내가 표시되어야 한다.

참조 문서는 [Supabase 리디렉션 설정](https://supabase.com/docs/guides/auth/redirect-urls), [PKCE 흐름](https://supabase.com/docs/guides/auth/sessions/pkce-flow), [Next.js 서버 인증](https://supabase.com/docs/guides/auth/server-side/nextjs)이다.
