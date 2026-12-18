-- 별도 검수 후에만 실행. 시드와 함께 자동 적용하지 않는다.
begin;
do $publish$
declare
  c constant uuid := 'be181218-0002-4000-8000-000000000000';
begin
  if (select count(*) from public.locations where case_id=c)<>4
    or (select count(*) from public.suspects where case_id=c)<>4
    or (select count(*) from private.suspect_secrets where case_id=c)<>4
    or (select count(*) from private.evidence_catalog where case_id=c)<>12
    or not exists(select 1 from private.case_secrets where case_id=c and jsonb_array_length(hints)=3)
    or (select count(*) from pg_proc where pronamespace='public'::regnamespace
      and proname in ('trace_turn','trace_interview','trace_progress','trace_scene','trace_finish')
      and position('early-bell' in prosrc)>0)<>5
    then raise exception 'incomplete early-bell v1'; end if;
  update public.cases set published=true where id=c and slug='early-bell' and version=1 and playable;
  if not found then raise exception 'missing playable case'; end if;
end;
$publish$;
commit;
