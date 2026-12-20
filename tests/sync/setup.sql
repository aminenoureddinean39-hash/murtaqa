drop database if exists synct; create database synct;
\c synct
create schema auth;
create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
create table public.docs (path text primary key check (path ~ '^[A-Za-z0-9_]+/[A-Za-z0-9_|:.\-]+$'),
  col text generated always as (split_part(path, '/', 1)) stored, data jsonb not null default '{}'::jsonb check (octet_length(data::text) < 400000),
  updated_at timestamptz default now(), updated_by uuid default auth.uid());
create table public.notelog (path text, op text);
create function public.murtaqa_notify_assign() returns trigger language plpgsql as $fn$
begin
  if coalesce(current_setting('murtaqa.sync', true), '') = 'on' then return new; end if;
  insert into public.notelog values (new.path, tg_op); return new;
end $fn$;
create trigger docs_notify_assign_ins after insert on public.docs for each row when ((new.col = 'access') or (new.col = 'tasks' and coalesce(new.data->>'assignee_id','') <> '')) execute function murtaqa_notify_assign();
create trigger docs_notify_visit after insert on public.docs for each row when (new.col = 'visits') execute function murtaqa_notify_assign();
insert into docs(path,data) values
 ('clubs/c2','{"name":"نادي السحابة","z":1,"a":[1,2]}'),
 ('sessions/s1','{"group_id":"g1","date":"2026-12-01","session_no":1}'),
 ('visits/v1','{"group_id":"g1","score":80}'),
 ('tasks/t1','{"title":"مهمة","assignee_id":"u9"}'),
 ('access/x','{"role":"admin"}');
