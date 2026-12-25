-- =====================================================================
--  مُرتقى — إعداد قاعدة البيانات في Supabase
--  يُنفَّذ مرّة واحدة: لوحة Supabase ← SQL Editor ← New query ← الصق ← Run
--  يمكن إعادة تنفيذه دون ضرر (لا يحذف بيانات).
-- =====================================================================

-- 1) جدول واحد يحفظ وثائق المنظومة كلّها بمسارها: «المجموعة/المعرّف»
create table if not exists public.docs (
  path       text primary key check (path ~ '^[A-Za-z0-9_]+/[A-Za-z0-9_|:.\-]+$' and length(path) <= 200),
  col        text generated always as (split_part(path, '/', 1)) stored,
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 400000),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists docs_col_idx on public.docs (col);

-- 2) مالك المنظومة (الإدارة العامة الأصلية). لا يُقرأ ولا يُكتب من التطبيق.
create table if not exists public.app_owner (uid uuid primary key);
alter table public.app_owner enable row level security;
revoke all on public.app_owner from anon, authenticated;

-- 3) دوالّ الصلاحية (تعمل بصلاحية مُنشئها لتقرأ الجداول دون أن تفتحها)
create or replace function public.murtaqa_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_owner where uid = auth.uid());
$$;

-- عضو = له وثيقة نطاق في access وليست موقوفة
create or replace function public.murtaqa_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.docs
    where path = 'access/' || auth.uid()::text
      and coalesce(data->>'status', 'active') <> 'suspended');
$$;

-- يدير الصلاحيات: المالك، أو من أُسندت إليه «الإدارة العامة»
create or replace function public.murtaqa_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.murtaqa_is_owner() or exists (select 1 from public.docs
    where path = 'access/' || auth.uid()::text
      and coalesce(data->>'status', 'active') <> 'suspended'
      and data->>'role' = 'admin');
$$;

revoke all on function public.murtaqa_is_owner(), public.murtaqa_is_member(), public.murtaqa_is_admin() from public, anon;
grant execute on function public.murtaqa_is_owner(), public.murtaqa_is_member(), public.murtaqa_is_admin() to authenticated;

-- 4) ختم التعديل: من عدّل ومتى (لا يُزوَّر من التطبيق)
create or replace function public.murtaqa_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists docs_stamp on public.docs;
create trigger docs_stamp before insert or update on public.docs
  for each row execute function public.murtaqa_stamp();
revoke execute on function public.murtaqa_stamp() from public, anon, authenticated;

-- 5) سياسات الوصول على مستوى الصفوف
alter table public.docs enable row level security;
revoke all on public.docs from anon;
grant select, insert, update, delete on public.docs to authenticated;
-- TRUNCATE لا تخضع لـ RLS: تُنزع مع ما لا يلزم التطبيق
revoke truncate, references, trigger on public.docs from authenticated, anon;

drop policy if exists docs_read   on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;

-- القراءة: الأعضاء والمالك يقرؤون المنظومة؛ وكلّ مستخدم يرى نطاقه وطلبه هو
create policy docs_read on public.docs for select to authenticated using (
  public.murtaqa_is_owner() or public.murtaqa_is_member()
  or path = 'access/' || auth.uid()::text
  or path = 'access_requests/' || auth.uid()::text
);

-- الكتابة:
--   • access (النطاقات): الإدارة وحدها
--   • access_requests: كلّ مستخدم يكتب طلبه هو وحده، والإدارة تحذف الطلبات
--   • ما سواهما: الأعضاء غير الموقوفين والمالك
create policy docs_insert on public.docs for insert to authenticated with check (
  case col
    when 'access' then public.murtaqa_is_admin()
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
    else public.murtaqa_is_owner() or public.murtaqa_is_member()
  end
);
create policy docs_update on public.docs for update to authenticated
  using (
    case col
      when 'access' then public.murtaqa_is_admin()
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
      else public.murtaqa_is_owner() or public.murtaqa_is_member()
    end)
  with check (
    case col
      when 'access' then public.murtaqa_is_admin()
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
      else public.murtaqa_is_owner() or public.murtaqa_is_member()
    end);
create policy docs_delete on public.docs for delete to authenticated using (
  case col
    when 'access' then public.murtaqa_is_admin()
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
    else public.murtaqa_is_owner() or public.murtaqa_is_member()
  end
);

-- =====================================================================
--  الخطوة الأخيرة — بعد أن تنشئ حسابك أنت في التطبيق (مرّة واحدة):
--  غيّر البريد أدناه إلى بريدك، ثمّ نفّذ هذا السطر وحده:
--
--  insert into public.app_owner (uid)
--    select id from auth.users where email = 'ضع-بريدك-هنا@example.com'
--    on conflict do nothing;
-- =====================================================================

-- =====================================================================
--  الإشعارات (طلبات الانضمام) — يُنفَّذ بعد نشر دالّة murtaqa-push
--  (مصدرها في web-src/functions/murtaqa-push/index.ts، تُنشر بـ verify_jwt = false)
--  غيّر رابط المشروع في الدالّة أدناه إن كان مشروعك غير هذا.
-- =====================================================================
create extension if not exists pg_net with schema extensions;

create table if not exists public.push_subs (
  uid        uuid not null default auth.uid(),
  endpoint   text not null check (endpoint ~ '^https://' and length(endpoint) < 1000),
  sub        jsonb not null check (pg_column_size(sub) < 4000),
  created_at timestamptz not null default now(),
  primary key (uid, endpoint)
);
alter table public.push_subs enable row level security;
revoke all on public.push_subs from anon, authenticated;
grant select, insert, update, delete on public.push_subs to authenticated;
drop policy if exists push_subs_own on public.push_subs;
create policy push_subs_own on public.push_subs for all to authenticated
  using (uid = (select auth.uid())) with check (uid = (select auth.uid()));

-- مفاتيح لا يقرؤها إلا الخادم: سرّ الربط بين القاعدة والدالّة، ومفاتيح VAPID (تولّدها الدالّة أوّل مرّة)
create table if not exists public.murtaqa_private (k text primary key, v text not null);
alter table public.murtaqa_private enable row level security;
revoke all on public.murtaqa_private from anon, authenticated;
insert into public.murtaqa_private (k, v)
  values ('hook', encode(extensions.gen_random_bytes(24), 'hex'))
  on conflict (k) do nothing;

create or replace function public.murtaqa_notify_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
    body := jsonb_build_object('type', 'request', 'path', new.path),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s),
    timeout_milliseconds := 8000);
  return new;
exception when others then
  return new;
end $$;
revoke execute on function public.murtaqa_notify_request() from public, anon, authenticated;

drop trigger if exists docs_notify_request on public.docs;
create trigger docs_notify_request after insert on public.docs
  for each row when (new.col = 'access_requests')
  execute function public.murtaqa_notify_request();

-- إشعار صاحب الإسناد: من أُسندت إليه صلاحية أو عُدّلت، ومن أُسندت إليه مهمّة متابعة
create or replace function public.murtaqa_notify_assign() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  -- مزامنة النسختين لا تُطلق إشعارات
  if coalesce(current_setting('murtaqa.sync', true), '') = 'on' then return new; end if;
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
    body := jsonb_build_object('type', case when new.col = 'access' then 'access' else 'task' end,
      'path', new.path, 'op', tg_op, 'actor', (select auth.uid())),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s),
    timeout_milliseconds := 8000);
  return new;
exception when others then
  return new;
end $$;
revoke execute on function public.murtaqa_notify_assign() from public, anon, authenticated;

drop trigger if exists docs_notify_assign_ins on public.docs;
create trigger docs_notify_assign_ins after insert on public.docs
  for each row when (new.col = 'access' or (new.col = 'tasks' and coalesce(new.data->>'assignee_id', '') <> ''))
  execute function public.murtaqa_notify_assign();

drop trigger if exists docs_notify_assign_upd on public.docs;
create trigger docs_notify_assign_upd after update on public.docs
  for each row when (
    (new.col = 'access' and (
      old.data->'role' is distinct from new.data->'role' or old.data->'roles' is distinct from new.data->'roles' or
      old.data->'club_id' is distinct from new.data->'club_id' or old.data->'group_ids' is distinct from new.data->'group_ids' or
      old.data->'modules' is distinct from new.data->'modules' or old.data->'status' is distinct from new.data->'status'))
    or (new.col = 'tasks' and coalesce(new.data->>'assignee_id', '') <> ''
      and old.data->>'assignee_id' is distinct from new.data->>'assignee_id'))
  execute function public.murtaqa_notify_assign();

-- استمارات النزول: يملؤها كلّ من له حساب ولو لم يُسنَد إليه نطاق، ويعدّلها صاحبها أو الإدارة.
-- ويُتاح لكلّ حساب قراءة أسماء النوادي والأفواج وحدها ليختار الفوج الذي نزل إليه.
drop policy if exists docs_read   on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;

create policy docs_read on public.docs for select to authenticated using (
  public.murtaqa_is_owner() or public.murtaqa_is_member()
  or path = 'access/' || auth.uid()::text
  or path = 'access_requests/' || auth.uid()::text
  or col in ('clubs', 'groups')
  or (col = 'visits' and data->>'by_id' = auth.uid()::text)
);
create policy docs_insert on public.docs for insert to authenticated with check (
  case col
    when 'access' then public.murtaqa_is_admin()
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
    when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin() or public.murtaqa_is_owner()
    else public.murtaqa_is_owner() or public.murtaqa_is_member()
  end
);
create policy docs_update on public.docs for update to authenticated
  using (
    case col
      when 'access' then public.murtaqa_is_admin()
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
      when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin() or public.murtaqa_is_owner()
      else public.murtaqa_is_owner() or public.murtaqa_is_member()
    end)
  with check (
    case col
      when 'access' then public.murtaqa_is_admin()
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
      when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin() or public.murtaqa_is_owner()
      else public.murtaqa_is_owner() or public.murtaqa_is_member()
    end);
create policy docs_delete on public.docs for delete to authenticated using (
  case col
    when 'access' then public.murtaqa_is_admin()
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
    when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin() or public.murtaqa_is_owner()
    else public.murtaqa_is_owner() or public.murtaqa_is_member()
  end
);

-- إشعار المربّي ومسؤولي النادي حين تُسجَّل استمارة نزول على فوجهم
drop trigger if exists docs_notify_visit on public.docs;
create trigger docs_notify_visit after insert on public.docs
  for each row when (new.col = 'visits')
  execute function public.murtaqa_notify_assign();

create or replace function public.murtaqa_notify_assign() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  -- مزامنة النسختين لا تُطلق إشعارات
  if coalesce(current_setting('murtaqa.sync', true), '') = 'on' then return new; end if;
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
    body := jsonb_build_object('type', case new.col when 'access' then 'access' when 'visits' then 'visit' else 'task' end,
      'path', new.path, 'op', tg_op, 'actor', (select auth.uid())),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s),
    timeout_milliseconds := 8000);
  return new;
exception when others then
  return new;
end $$;
revoke execute on function public.murtaqa_notify_assign() from public, anon, authenticated;

-- «اسأل سؤالًا»: عدّاد الأسئلة اليوميّ لكلّ مستخدم (تقرؤه دالّة murtaqa-ask وحدها بمفتاح الخادم)
create table if not exists public.murtaqa_ask_log (
  uid uuid not null, day date not null, n int not null default 0,
  primary key (uid, day));
alter table public.murtaqa_ask_log enable row level security;
revoke all on public.murtaqa_ask_log from anon, authenticated;
-- الاستهلاك: الوحدات المُدخَلة والمُخرَجة وعمليات البحث والكلفة التقريبية بالدولار
alter table public.murtaqa_ask_log add column if not exists in_tok bigint not null default 0;
alter table public.murtaqa_ask_log add column if not exists out_tok bigint not null default 0;
alter table public.murtaqa_ask_log add column if not exists searches int not null default 0;
alter table public.murtaqa_ask_log add column if not exists usd numeric(12,5) not null default 0;
create or replace function public.murtaqa_ask_add(p_uid uuid, p_day date, p_in bigint, p_out bigint, p_s int, p_usd numeric)
returns void language sql security definer set search_path = public as $$
  insert into public.murtaqa_ask_log (uid, day, n, in_tok, out_tok, searches, usd) values (p_uid, p_day, 0, p_in, p_out, p_s, p_usd)
  on conflict (uid, day) do update set in_tok = murtaqa_ask_log.in_tok + excluded.in_tok, out_tok = murtaqa_ask_log.out_tok + excluded.out_tok,
    searches = murtaqa_ask_log.searches + excluded.searches, usd = murtaqa_ask_log.usd + excluded.usd;
$$;
revoke execute on function public.murtaqa_ask_add(uuid, date, bigint, bigint, int, numeric) from public, anon, authenticated;
grant execute on function public.murtaqa_ask_add(uuid, date, bigint, bigint, int, numeric) to service_role;
-- الحدّ اليوميّ (يُعدَّل من هنا): عشرة طلبات لكلّ مستخدم
insert into public.murtaqa_private (k, v) values ('ask_daily', '10') on conflict (k) do nothing;
-- ميزانية Claude الشهرية بالدولار (بعدها يُستعمل المجّاني حتى أوّل الشهر؛ -1 بلا حدّ)
insert into public.murtaqa_private (k, v) values ('ask_budget_usd', '20') on conflict (k) do nothing;

-- =====================================================================
-- حذف الحساب (شرط Google Play): يحذف المستخدم حسابه بنفسه مع بياناته الشخصيّة.
-- تبقى السجلّات التربويّة التي أدخلها (حصص، متربّين، زيارات) لأنها سجلّات المنظومة لا بياناته الشخصيّة.
-- لا يُحذف حساب مالك المنظومة بهذا الطريق حتى لا تبقى المنظومة بلا مالك.
-- =====================================================================
create or replace function public.murtaqa_delete_me() returns text
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.app_owner where uid = me) then return 'owner'; end if;
  delete from public.docs where path in ('access/' || me::text, 'access_requests/' || me::text);
  delete from public.push_subs where uid = me;
  delete from public.murtaqa_ask_log where uid = me;
  delete from auth.users where id = me;
  return 'deleted';
end $$;
revoke execute on function public.murtaqa_delete_me() from public, anon;
grant execute on function public.murtaqa_delete_me() to authenticated;

-- =====================================================================
-- المنظومات المتعدّدة والمساحة التجريبيّة: نفّذ بعد هذا الملفّ web-src/orgs.sql ثمّ web-src/seats.sql ثمّ web-src/seat_email.sql ثمّ web-src/private.sql
-- =====================================================================
