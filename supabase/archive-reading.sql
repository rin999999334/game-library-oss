-- Private reading projection. Original archive inventory remains separate.
begin;
create table if not exists public.archive_reading_parts (
 event_id uuid not null references public.events(id), part text not null check(part in ('index','rules')),
 payload jsonb not null, primary key(event_id,part)
);
create table if not exists public.archive_reading_documents (
 event_id uuid not null references public.events(id), doc_id text not null,
 medium text not null check(medium in ('blog','board')), summary jsonb not null,
 payload jsonb not null, search_text text not null, primary key(event_id,doc_id)
);
alter table public.archive_reading_parts enable row level security;
alter table public.archive_reading_documents enable row level security;
revoke all on public.archive_reading_parts,public.archive_reading_documents from anon,authenticated;
grant select on public.archive_reading_parts,public.archive_reading_documents to authenticated;
grant all on public.archive_reading_parts,public.archive_reading_documents to service_role;
create policy archive_reading_admin on public.archive_reading_parts for select to authenticated using ((select public.is_game_db_admin()));
create policy archive_reading_admin on public.archive_reading_documents for select to authenticated using ((select public.is_game_db_admin()));
create or replace function public.read_game_archive(game uuid, section text default 'index', document text default '', query text default '', page_size integer default 40)
returns jsonb language plpgsql stable security invoker set search_path='' as $$
declare base jsonb; found jsonb; total bigint; matched boolean;
begin
 if not (select public.is_game_db_admin()) then raise exception 'Archive administrator login required' using errcode='42501'; end if;
 if section not in ('index','rules','doc','board','search') then raise exception 'Unknown archive section'; end if;
 select payload into base from public.archive_reading_parts where event_id=game and part='index';
 if base is null then raise exception 'Archive unavailable'; end if;
 if section='index' then return base; end if;
 if section='rules' then return (select payload from public.archive_reading_parts where event_id=game and part='rules'); end if;
 base:=base||jsonb_build_object('docs','[]'::jsonb,'master_articles','[]'::jsonb);
 if section='doc' then
  select coalesce(jsonb_agg(payload),'[]'::jsonb) into found from public.archive_reading_documents where event_id=game and doc_id=document;
 else
  select count(*) into total from public.archive_reading_documents where event_id=game and (section<>'board' or medium='board') and strpos(search_text,lower(normalize(trim(query),NFC)))>0;
  select coalesce(jsonb_agg(x.summary order by x.doc_id),'[]'::jsonb) into found from (select summary,doc_id from public.archive_reading_documents where event_id=game and (section<>'board' or medium='board') and strpos(search_text,lower(normalize(trim(query),NFC)))>0 order by doc_id limit least(100,greatest(1,page_size))) x;
  select exists(select 1 from public.archive_reading_parts p, jsonb_array_elements(p.payload->'rule_blocks') b where p.event_id=game and p.part='rules' and strpos(lower(normalize(b->>'text',NFC)),lower(normalize(trim(query),NFC)))>0) into matched;
  base:=base||jsonb_build_object('total',total,'rule_match',matched);
 end if;
 return base||jsonb_build_object('docs',found);
end $$;
revoke all on function public.read_game_archive(uuid,text,text,text,integer) from public,anon;
grant execute on function public.read_game_archive(uuid,text,text,text,integer) to authenticated,service_role;
-- Only existing administrators can read private archive objects.
create policy archive_reading_media on storage.objects for select to authenticated using(bucket_id='archive-internal' and (select public.is_game_db_admin()));
commit;
