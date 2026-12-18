# 사건 이미지 운영

## 버킷 준비

[Storage 마이그레이션](../supabase/migrations/20261215001000_storage.sql)을 기존 마이그레이션 다음에 적용한다. Supabase Dashboard의 Storage → Buckets에서 아래 두 버킷을 만든다. 기존 버킷이 같은 이름을 사용한다면 내용과 정책을 먼저 확인한다.

| ID | Public bucket | 최대 크기 | 허용 MIME |
| --- | --- | --- | --- |
| trace-public | 켬 | 5 MiB (5242880바이트) | image/jpeg, image/png, image/webp |
| trace-evidence | 끔 | 5 MiB (5242880바이트) | image/jpeg, image/png, image/webp |

대신 프로젝트 루트에서 운영자만 다음 명령을 실행해도 된다. .env.local의 NEXT_PUBLIC_SUPABASE_URL과 SUPABASE_SERVICE_ROLE_KEY를 사용한다. 대상 프로젝트를 먼저 확인한다. 누락된 버킷만 만들고 기존 설정이 다르면 중단한다. 파일은 업로드하지 않는다.

```powershell
node --env-file=.env.local supabase/scripts/setup-storage.mjs
```

Storage 관리 테이블의 전역 권한은 다른 버킷과 공유한다. 해당 두 버킷에만 제한형 RLS 정책을 적용해 anon과 authenticated의 목록 조회, 직접 읽기와 쓰기, 이동, 삭제 및 버킷 설정 변경을 차단한다. [공개 파일 URL](https://supabase.com/docs/guides/storage/buckets/fundamentals)은 별도 SELECT 정책 없이 누구나 열 수 있다. 공개 전 사건 자료나 정답이 포함된 이미지를 공개 버킷에 넣지 않는다. private 스키마는 Data API 노출 목록에서 제외한다.

## 운영자 등록

1. Dashboard에서 원본을 검토하고 위치, 작성자, 설명 등 EXIF 메타데이터를 제거한다. 실제 JPEG, PNG, WebP만 사용한다. 이미지의 핵심 정보는 증거 설명에도 적는다.
2. 공개 버킷의 covers/와 portraits/ 아래에 각각 표지와 용의자 사진을 올린다. 파일 이름은 영문 소문자, 숫자, 밑줄, 하이픈 1~96자와 소문자 확장자 jpg, jpeg, png, webp를 쓴다. 권장 크기는 표지 1200×800, 인물 256×256이다.
3. 비공개 버킷은 files/ 아래에 새 UUID v4를 파일 이름으로 사용한다. PowerShell에서 [guid]::NewGuid().ToString("D")로 생성한다. 사건, 인물, 정답, 증거 ID는 이름이나 디렉터리에 포함하지 않는다. 교체 시에도 새 경로를 사용한다.
4. 업로드가 끝나면 SQL Editor에서 아래 예시의 ID와 경로를 실제 값으로 바꿔 필요한 문장만 실행한다. 버킷은 각 테이블의 고정 기본값으로 저장된다. 경로에는 버킷 이름, 맨 앞 슬래시, URL, 토큰을 넣지 않는다. 미등록 시 NULL을 유지한다.

```sql
update public.cases set thumbnail_path='covers/exhibition.webp'
where id='<사건 UUID>';
update public.suspects set portrait_path='portraits/p01.webp'
where case_id='<사건 UUID>' and id='<용의자 UUID>';
update private.evidence_catalog set image_path='files/<무작위 UUID v4>.webp'
where case_id='<사건 UUID>' and id='<증거 UUID>';
```

## 접근과 재발급

증거함을 펼치면 GET /api/evidence-image에 session과 evidence UUID만 보낸다. 서버가 인증한 사용자 ID로 trace_evidence_image를 실행한다. 소유권, 동일 사건의 발견 기록, 비공개 버킷을 확인한 뒤 60초 signed URL을 발급한다. 비로그인은 401, 잘못된 ID는 400, 타인 회차, 미발견, 경로 미등록은 모두 404다. 발급 장애는 503이다. 등록이 없더라도 텍스트로 수사할 수 있다.

**만료 전에는 주소를 가진 누구나 파일을 볼 수 있다.** 로그아웃해도 이미 발급한 주소는 즉시 무효화되지 않으며 다운로드한 사본은 회수할 수 없다. 서명 주소를 DB, 로그, 분석 도구에 남기지 않는다. API 응답은 private, no-store이고 증거 이미지는 Next 이미지 최적화 캐시를 거치지 않는다. 상세를 닫았다 열거나 이미지 다시 불러오기를 누르면 접근 조건을 재검사한다.

실제 파일 등록 후 본인 회차의 발견 전후, 타인 회차, 비로그인 접근을 비교한다. 만료 후 기존 링크가 거부되는지 캐시를 비운 별도 브라우저에서 확인하고 재발급 후 표시를 확인한다. 일반 계정으로 원본 파일 목록과 업로드, 덮어쓰기, 삭제가 차단되는지도 확인한다.
