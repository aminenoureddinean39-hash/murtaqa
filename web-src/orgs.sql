-- =====================================================================
--  مُرتقى — المنظومات المتعدّدة والمساحة التجريبيّة
--  يُنفَّذ بعد supabase.sql (ويمكن إعادة تنفيذه دون ضرر).
--  • كلّ حساب جديد تُنشأ له «مساحة تجريبيّة» خاصّة به: فارغة، وكلّ شيء فيها مفتوح له وحده.
--  • تتحوّل المساحة التجريبيّة إلى منظومة فعليّة بموافقة مالك المنصّة.
--  • يُنضمّ إلى منظومة برمز/رابط دعوة (طلبٌ تقبله إدارتها) أو ببريد تضيفه إدارتها مسبقًا.
--  • البيانات القائمة كلّها في المنظومة الأصليّة «main».
--  لا يقرأ أحدٌ بيانات منظومة ليس عضوًا فيها، ولا مالك المنصّة نفسه.
-- =====================================================================

-- 1) المنظومات
create table if not exists public.orgs (
  id           text primary key check (id ~ '^[a-z0-9_]{3,40}$'),
  name         text not null check (length(name) between 1 and 120),
  owner        uuid not null,
  kind         text not null default 'trial' check (kind in ('trial', 'org')),
  join_code    text unique check (join_code ~ '^[A-Z0-9]{6,12}$'),
  req_name     text check (length(req_name) <= 120),
  req_note     text check (length(req_note) <= 600),
  req_status   text check (req_status in ('pending', 'rejected')),
  req_at       timestamptz,
  created_at   timestamptz not null default now()
);
create index if not exists orgs_owner_idx on public.orgs (owner);
alter table public.orgs enable row level security;
revoke all on public.orgs from anon, authenticated;

-- الدعوات بالبريد: تضيفها إدارة المنظومة، ويُطالِب بها صاحب البريد عند دخوله
create table if not exists public.org_invites (
  org   text not null,
  email text not null check (email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' and email = lower(email)),
  data  jsonb not null default '{}'::jsonb check (pg_column_size(data) < 4000),
  by_uid uuid, at timestamptz not null default now(),
  primary key (org, email)
);
alter table public.org_invites enable row level security;
revoke all on public.org_invites from anon, authenticated;

-- المنظومة الأصليّة يملكها مالك المنصّة
insert into public.orgs (id, name, owner, kind)
  select 'main', 'المنظومة', uid, 'org' from public.app_owner limit 1
  on conflict (id) do nothing;

-- 2) عمود المنظومة في الوثائق، والمفتاح (المنظومة، المسار)
alter table public.docs add column if not exists org text not null default 'main';
do $$ begin
  if (select array_length(conkey, 1) from pg_constraint where conname = 'docs_pkey' and conrelid = 'public.docs'::regclass) = 1 then
    alter table public.docs drop constraint docs_pkey;
    alter table public.docs add constraint docs_pkey primary key (org, path);
  end if;
  if not exists (select 1 from pg_constraint where conname = 'docs_org_check' and conrelid = 'public.docs'::regclass) then
    alter table public.docs add constraint docs_org_check check (org ~ '^[a-z0-9_]{3,40}$');
  end if;
end $$;
create index if not exists docs_org_col_idx on public.docs (org, col);
drop index if exists public.docs_col_idx;

-- لا تنتقل وثيقةٌ من منظومة إلى أخرى بالتعديل
create or replace function public.murtaqa_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  if tg_op = 'UPDATE' then new.org := old.org; end if;
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
revoke execute on function public.murtaqa_stamp() from public, anon, authenticated;

-- 3) دوالّ الصلاحية لكلّ منظومة
create or replace function public.murtaqa_is_owner(o text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.orgs where id = o and owner = auth.uid())
      or (o = 'main' and exists (select 1 from public.app_owner where uid = auth.uid()));
$$;
create or replace function public.murtaqa_is_member(o text) returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.docs
    where org = o and path = 'access/' || auth.uid()::text
      and coalesce(data->>'status', 'active') <> 'suspended');
$$;
create or replace function public.murtaqa_is_admin(o text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.murtaqa_is_owner(o) or exists (select 1 from public.docs
    where org = o and path = 'access/' || auth.uid()::text
      and coalesce(data->>'status', 'active') <> 'suspended'
      and data->>'role' = 'admin');
$$;
-- له صلة بالمنظومة: مالكها أو عضوٌ فيها أو صاحب طلب انضمام إليها
create or replace function public.murtaqa_in_org(o text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.murtaqa_is_owner(o) or exists (select 1 from public.docs
    where org = o and path in ('access/' || auth.uid()::text, 'access_requests/' || auth.uid()::text));
$$;
-- الصيغ القديمة (بلا وسيط) تعني المنظومة الأصليّة
create or replace function public.murtaqa_is_owner() returns boolean
language sql stable security definer set search_path = public as $$ select public.murtaqa_is_owner('main'); $$;
create or replace function public.murtaqa_is_member() returns boolean
language sql stable security definer set search_path = public as $$ select public.murtaqa_is_member('main'); $$;
create or replace function public.murtaqa_is_admin() returns boolean
language sql stable security definer set search_path = public as $$ select public.murtaqa_is_admin('main'); $$;
revoke all on function public.murtaqa_is_owner(text), public.murtaqa_is_member(text), public.murtaqa_is_admin(text), public.murtaqa_in_org(text) from public, anon;
grant execute on function public.murtaqa_is_owner(text), public.murtaqa_is_member(text), public.murtaqa_is_admin(text), public.murtaqa_in_org(text) to authenticated;

-- 4) سياسات الوصول: كلّ صفّ يُحكم بمنظومته
drop policy if exists docs_read   on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;

create policy docs_read on public.docs for select to authenticated using (
  public.murtaqa_is_owner(org) or public.murtaqa_is_member(org)
  or path = 'access/' || auth.uid()::text
  or path = 'access_requests/' || auth.uid()::text
  or (col in ('clubs', 'groups') and public.murtaqa_in_org(org))
  or (col = 'visits' and data->>'by_id' = auth.uid()::text)
);
-- طلب الانضمام إلى منظومة غير الأصليّة لا يُنشأ إلا برمز الدعوة (murtaqa_join)
create policy docs_insert on public.docs for insert to authenticated with check (
  case col
    when 'access' then public.murtaqa_is_admin(org)
    when 'access_requests' then (path = 'access_requests/' || auth.uid()::text and org = 'main') or public.murtaqa_is_admin(org)
    when 'visits' then (data->>'by_id' = auth.uid()::text and public.murtaqa_in_org(org)) or public.murtaqa_is_admin(org)
    else public.murtaqa_is_owner(org) or public.murtaqa_is_member(org)
  end
);
create policy docs_update on public.docs for update to authenticated
  using (
    case col
      when 'access' then public.murtaqa_is_admin(org)
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin(org)
      when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin(org)
      else public.murtaqa_is_owner(org) or public.murtaqa_is_member(org)
    end)
  with check (
    case col
      when 'access' then public.murtaqa_is_admin(org)
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin(org)
      when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin(org)
      else public.murtaqa_is_owner(org) or public.murtaqa_is_member(org)
    end);
create policy docs_delete on public.docs for delete to authenticated using (
  case col
    when 'access' then public.murtaqa_is_admin(org)
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin(org)
    when 'visits' then data->>'by_id' = auth.uid()::text or public.murtaqa_is_admin(org)
    else public.murtaqa_is_owner(org) or public.murtaqa_is_member(org)
  end
);

-- 5) الإشعارات تحمل المنظومة
create or replace function public.murtaqa_notify_request() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
    body := jsonb_build_object('type', 'request', 'path', new.path, 'org', new.org),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s),
    timeout_milliseconds := 8000);
  return new;
exception when others then
  return new;
end $$;
create or replace function public.murtaqa_notify_assign() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if coalesce(current_setting('murtaqa.sync', true), '') = 'on' then return new; end if;
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return new; end if;
  perform net.http_post(
    url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
    body := jsonb_build_object('type', case new.col when 'access' then 'access' when 'visits' then 'visit' else 'task' end,
      'path', new.path, 'org', new.org, 'op', tg_op, 'actor', (select auth.uid())),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s),
    timeout_milliseconds := 8000);
  return new;
exception when others then
  return new;
end $$;
revoke execute on function public.murtaqa_notify_request(), public.murtaqa_notify_assign() from public, anon, authenticated;

-- 6) دوالّ التطبيق
create or replace function public.murtaqa_rand(n int, abc text) returns text
language sql volatile set search_path = public, extensions as $$
  select string_agg(substr(abc, 1 + (get_byte(b, i) % length(abc)), 1), '')
  from (select extensions.gen_random_bytes(n) b) x, generate_series(0, n - 1) i;
$$;
revoke execute on function public.murtaqa_rand(int, text) from public, anon, authenticated;

-- (تحلّ محلّها التي في member.sql، فيُنفَّذ بعد هذا الملفّ)
-- منظوماتي: ما أملكه، وما أنا عضوٌ فيه، وما طلبتُ الانضمام إليه
create or replace function public.murtaqa_my_orgs() returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() u),
  mine as (
    select o.id, 'owner' rel from public.orgs o, me where o.owner = me.u
    union select 'main', 'owner' from public.app_owner, me where uid = me.u
    union select d.org, case when coalesce(d.data->>'status', 'active') = 'suspended' then 'suspended' else 'member' end
      from public.docs d, me where d.path = 'access/' || me.u::text
    union select d.org, 'pending' from public.docs d, me where d.path = 'access_requests/' || me.u::text
  ),
  best as (select distinct on (id) id, rel from mine
    order by id, case rel when 'owner' then 0 when 'member' then 1 when 'suspended' then 2 else 3 end)
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'rel', b.rel, 'name', coalesce(o.name, 'المنظومة'), 'kind', coalesce(o.kind, 'org'),
      'req', o.req_status, 'req_name', case when b.rel = 'owner' then o.req_name end,
      'admin', public.murtaqa_is_admin(b.id))
    order by (coalesce(o.kind, 'org') = 'trial'), o.created_at nulls first), '[]'::jsonb)
  from best b left join public.orgs o on o.id = b.id;
$$;

-- مساحة تجريبيّة جديدة (أو القائمة إن وُجدت)
create or replace function public.murtaqa_new_trial() returns text
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); t text;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select id into t from public.orgs where owner = me and kind = 'trial' order by created_at limit 1;
  if t is not null then return t; end if;
  t := 't' || public.murtaqa_rand(11, 'abcdefghijklmnopqrstuvwxyz0123456789');
  insert into public.orgs (id, name, owner, kind) values (t, 'مساحتي التجريبيّة', me, 'trial');
  return t;
end $$;

-- عند كلّ دخول: تُستلم الدعوات المرسلة إلى بريدي، ويُنشأ لمن لا منظومة له مساحةٌ تجريبيّة
create or replace function public.murtaqa_start() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); u record; i record;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select email, email_confirmed_at, raw_user_meta_data->>'name' nm into u from auth.users where id = me;
  if u.email is not null and u.email_confirmed_at is not null then
    for i in select * from public.org_invites where email = lower(u.email) loop
      insert into public.docs (org, path, data)
        values (i.org, 'access/' || me::text,
          jsonb_strip_nulls(i.data || jsonb_build_object('name', coalesce(u.nm, split_part(u.email, '@', 1)), 'email', lower(u.email), 'status', 'active')))
        on conflict (org, path) do nothing;
      delete from public.docs where org = i.org and path = 'access_requests/' || me::text;
      delete from public.org_invites where org = i.org and email = i.email;
    end loop;
  end if;
  if public.murtaqa_my_orgs() = '[]'::jsonb then perform public.murtaqa_new_trial(); end if;
  return public.murtaqa_my_orgs();
end $$;

-- الانضمام برمز الدعوة: يُسجَّل طلبٌ تقبله إدارة المنظومة
create or replace function public.murtaqa_join(code text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); o record; u record;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select id, name into o from public.orgs where join_code = upper(trim(code)) and kind = 'org';
  if o.id is null then return jsonb_build_object('error', 'code'); end if;
  if not exists (select 1 from public.docs where org = o.id and path = 'access/' || me::text) and not public.murtaqa_is_owner(o.id) then
    select email, raw_user_meta_data->>'name' nm into u from auth.users where id = me;
    insert into public.docs (org, path, data)
      values (o.id, 'access_requests/' || me::text, jsonb_strip_nulls(jsonb_build_object(
        'name', coalesce(u.nm, split_part(u.email, '@', 1)), 'email', u.email, 'at', to_char(now(), 'YYYY-MM-DD'), 'via', 'code')))
      on conflict (org, path) do nothing;
  end if;
  return jsonb_build_object('id', o.id, 'name', o.name);
end $$;

-- لوحة إدارة المنظومة: الاسم والرمز والدعوات (لإدارتها وحدها)
create or replace function public.murtaqa_org_info(o text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare r record;
begin
  if not public.murtaqa_is_admin(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into r from public.orgs where id = o;
  if r.id is null then return jsonb_build_object('id', o, 'name', 'المنظومة', 'kind', 'org', 'invites', '[]'::jsonb); end if;
  if r.kind = 'org' and r.join_code is null then
    update public.orgs set join_code = public.murtaqa_rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789') where id = o returning * into r;
  end if;
  return jsonb_build_object('id', r.id, 'name', r.name, 'kind', r.kind, 'code', r.join_code,
    'owner', r.owner = auth.uid(), 'req', r.req_status, 'req_name', r.req_name,
    'invites', coalesce((select jsonb_agg(jsonb_build_object('email', email, 'data', data, 'at', at) order by at desc)
      from public.org_invites where org = o), '[]'::jsonb));
end $$;

create or replace function public.murtaqa_org_code(o text) returns text
language plpgsql security definer set search_path = public as $$
declare c text;
begin
  if not public.murtaqa_is_admin(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  update public.orgs set join_code = public.murtaqa_rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789')
    where id = o and kind = 'org' returning join_code into c;
  return c;
end $$;

create or replace function public.murtaqa_org_rename(o text, nm text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.murtaqa_is_owner(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  if length(trim(nm)) not between 2 and 120 then raise exception 'bad name' using errcode = '23514'; end if;
  update public.orgs set name = trim(nm) where id = o;
end $$;

-- دعوة ببريد: صفاتٌ معروفة فقط
drop function if exists public.murtaqa_invite(text, text, jsonb);
drop function if exists public.murtaqa_invite(text, text, jsonb, text, jsonb);
create or replace function public.murtaqa_invite(o text, mail text, roles jsonb, club text default null, mods jsonb default null, circle text default null) returns void
language plpgsql security definer set search_path = public as $$
declare rs jsonb; ms jsonb; c text := nullif(trim(club), ''); m text := lower(trim(mail));
begin
  if not public.murtaqa_is_admin(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  if (select kind from public.orgs where id = o) is distinct from 'org' and o <> 'main' then raise exception 'trial' using errcode = '42501'; end if;
  select coalesce(jsonb_agg(x), '[]'::jsonb) into rs from jsonb_array_elements_text(coalesce(roles, '[]'::jsonb)) x
    where x in ('admin', 'followup', 'club_manager', 'club_followup', 'module_lead', 'mentor', 'assistant', 'raheel',
      'secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty', 'awtad_lead', 'circle_teacher', 'quran_head');
  if jsonb_array_length(rs) = 0 then rs := '["mentor"]'::jsonb; end if;
  if c is not null and not exists (select 1 from public.docs d where d.org = o and d.path = 'clubs/' || c) then
    raise exception 'no club' using errcode = '23514'; end if;
  if nullif(trim(circle), '') is not null and not exists (select 1 from public.docs d where d.org = o and d.path = 'circles/' || trim(circle)) then
    raise exception 'no circle' using errcode = '23514'; end if;
  -- صفات المكتب لا تعمل إلا في نادٍ
  if c is null and rs ?| array['secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty', 'quran_head'] then
    raise exception 'club needed' using errcode = '23514'; end if;
  select jsonb_agg(x) into ms from jsonb_array_elements_text(coalesce(mods, '[]'::jsonb)) x
    where x in ('manhal', 'zad', 'rawahil', 'sabili', 'nour', 'awtad');
  insert into public.org_invites (org, email, data, by_uid)
    values (o, m, jsonb_strip_nulls(jsonb_build_object('role', rs->>0, 'roles', rs, 'club_id', c, 'modules', ms,
      'circle_ids', case when rs ? 'circle_teacher' and nullif(trim(circle), '') is not null then jsonb_build_array(trim(circle)) end)), auth.uid())
    on conflict (org, email) do update set data = excluded.data, by_uid = excluded.by_uid, at = now();
end $$;
create or replace function public.murtaqa_uninvite(o text, mail text) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not public.murtaqa_is_admin(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.org_invites where org = o and email = lower(trim(mail));
end $$;

-- طلب تحويل المساحة التجريبيّة إلى منظومة فعليّة (يصل إلى مالك المنصّة)
create or replace function public.murtaqa_request_org(o text, nm text, note text) returns void
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  if not exists (select 1 from public.orgs where id = o and owner = auth.uid() and kind = 'trial') then
    raise exception 'forbidden' using errcode = '42501'; end if;
  if length(trim(nm)) not between 2 and 120 then raise exception 'bad name' using errcode = '23514'; end if;
  update public.orgs set req_name = trim(nm), req_note = left(trim(coalesce(note, '')), 600), req_status = 'pending', req_at = now() where id = o;
  select v into s from public.murtaqa_private where k = 'hook';
  if s is not null then
    begin
      perform net.http_post(url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
        body := jsonb_build_object('type', 'org_request', 'org', o),
        headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s), timeout_milliseconds := 8000);
    exception when others then null; end;
  end if;
end $$;

-- مالك المنصّة: الطلبات، والقرار فيها
create or replace function public.murtaqa_org_requests() returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not exists (select 1 from public.app_owner where uid = auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(jsonb_build_object('id', o.id, 'name', o.req_name, 'note', o.req_note, 'at', o.req_at,
      'by', coalesce(u.raw_user_meta_data->>'name', ''), 'email', u.email,
      'docs', (select count(*) from public.docs d where d.org = o.id)) order by o.req_at)
    from public.orgs o left join auth.users u on u.id = o.owner where o.req_status = 'pending'), '[]'::jsonb);
end $$;
create or replace function public.murtaqa_decide_org(o text, ok boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not exists (select 1 from public.app_owner where uid = auth.uid()) then raise exception 'forbidden' using errcode = '42501'; end if;
  if ok then
    update public.orgs set kind = 'org', name = coalesce(req_name, name), req_status = null,
      join_code = coalesce(join_code, public.murtaqa_rand(8, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'))
      where id = o and req_status = 'pending';
  else
    update public.orgs set req_status = 'rejected' where id = o and req_status = 'pending';
  end if;
end $$;

-- 7) حذف الحساب: تُحذف مساحاته التجريبيّة كلّها، ولا يُحذف من يملك منظومة فعليّة
create or replace function public.murtaqa_delete_me() returns text
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid();
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  if exists (select 1 from public.app_owner where uid = me)
     or exists (select 1 from public.orgs where owner = me and kind = 'org') then return 'owner'; end if;
  delete from public.docs where org in (select id from public.orgs where owner = me and kind = 'trial');
  delete from public.orgs where owner = me and kind = 'trial';
  delete from public.docs where path in ('access/' || me::text, 'access_requests/' || me::text);
  delete from public.push_subs where uid = me;
  delete from public.murtaqa_ask_log where uid = me;
  delete from auth.users where id = me;
  return 'deleted';
end $$;

revoke execute on function public.murtaqa_my_orgs(), public.murtaqa_new_trial(), public.murtaqa_start(), public.murtaqa_join(text),
  public.murtaqa_org_info(text), public.murtaqa_org_code(text), public.murtaqa_org_rename(text, text),
  public.murtaqa_invite(text, text, jsonb, text, jsonb, text), public.murtaqa_uninvite(text, text), public.murtaqa_request_org(text, text, text),
  public.murtaqa_org_requests(), public.murtaqa_decide_org(text, boolean), public.murtaqa_delete_me() from public, anon;
grant execute on function public.murtaqa_my_orgs(), public.murtaqa_new_trial(), public.murtaqa_start(), public.murtaqa_join(text),
  public.murtaqa_org_info(text), public.murtaqa_org_code(text), public.murtaqa_org_rename(text, text),
  public.murtaqa_invite(text, text, jsonb, text, jsonb, text), public.murtaqa_uninvite(text, text), public.murtaqa_request_org(text, text, text),
  public.murtaqa_org_requests(), public.murtaqa_decide_org(text, boolean), public.murtaqa_delete_me() to authenticated;
