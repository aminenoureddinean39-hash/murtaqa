-- =====================================================================
--  مُرتقى — قواعد الكتابة في القاعدة نفسها، وسجلّ الإدارة، وتذكير يوم الحصّة
--  يُنفَّذ بعد private.sql (ويمكن إعادة تنفيذه دون ضرر).
--  كانت الواجهة وحدها تمنع عضو نادٍ من تعديل حصص نادٍ آخر؛ فصارت القاعدة تمنعه هي أيضًا.
--  القواعد مطابقة لقواعد التطبيق (okGroup وokClub وcanManageGroup في js/core.js)، وما لا نطاق له يبقى كما كان.
-- =====================================================================

-- نطاق المستخدم: فوج بعينه (مربّيه ومساعده، وصفات النادي في ناديه)، ونادٍ بعينه
create or replace function public.murtaqa_ok_group(o text, a jsonb, gid text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(a->'roles' ? 'followup' or a->'group_ids' ? gid
    or (a->'roles' ?| array['club_manager', 'club_followup', 'module_lead'] and coalesce(a->>'club_id', '') <> ''
      and a->>'club_id' = (select data->>'club_id' from public.docs where org = o and path = 'groups/' || gid)), false);
$$;
create or replace function public.murtaqa_ok_club(o text, a jsonb, club text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(club, '') = '' or coalesce(a->'roles' ? 'followup' or a->>'club_id' = club, false)
    or exists (select 1 from public.docs where org = o and path in (select 'groups/' || g from jsonb_array_elements_text(a->'group_ids') g) and data->>'club_id' = club);
$$;

-- الحلقة القرآنيّة: معلّمها، وصفات النادي ومدير المدرسة القرآنيّة في ناديها
create or replace function public.murtaqa_ok_circle(o text, a jsonb, cid text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(a->'roles' ? 'followup' or a->'circle_ids' ? cid
    or (a->'roles' ?| array['club_manager', 'club_followup', 'module_lead', 'quran_head'] and coalesce(a->>'club_id', '') <> ''
      and a->>'club_id' = (select data->>'club_id' from public.docs where org = o and path = 'circles/' || cid)), false);
$$;

-- هل للمستخدم الحاليّ أن يكتب هذه الوثيقة (أو يحذفها)؟
create or replace function public.murtaqa_may(o text, p text, d jsonb, del boolean default false) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare c text := split_part(p, '/', 1); k text := split_part(p, '/', 2); me text := auth.uid()::text; a jsonb; g text; helper boolean;
begin
  if me is null then return false; end if;
  if c in ('access', 'access_requests', 'visits') then return true; end if;   -- لها قواعدها في docs_insert وأخواتها
  if public.murtaqa_is_admin(o) then return true; end if;
  if c in ('config', 'sync', 'ops', 'axes') then return false; end if;
  a := public.murtaqa_my_access(o);
  if a is null then return false; end if;
  if a->'roles' ? 'followup' then return true; end if;
  if c in ('clubs', 'guide') then return false; end if;
  helper := not a->'roles' ?| array['club_manager', 'club_followup', 'module_lead', 'mentor'];   -- مساعد المربّي وحده
  if c = 'groups' then
    return public.murtaqa_manages_club(o, d->>'club_id') or (not del and not helper and a->'group_ids' ? k);
  elsif c = 'staff' then
    -- والمربّي يضيف مساعده في فوجه، ما لم يُربط بحساب
    return public.murtaqa_manages_group(o, d->>'group_id') or coalesce(a->'roles' ? 'mentor' and a->'group_ids' ? (d->>'group_id') and d->>'role' = 'مساعد المربّي' and coalesce(d->>'account_id', '') = '', false);
  elsif c = 'members' then
    return public.murtaqa_manages_group(o, d->>'group_id') or (not del and not helper and public.murtaqa_ok_group(o, a, d->>'group_id'));
  elsif c = 'joins' then   -- متربٍّ يقترحه المساعد في فوجه: يكتب ما اقترحه هو، ويبتّ فيه المربّي ومن يدير الفوج
    return public.murtaqa_manages_group(o, d->>'group_id') or (public.murtaqa_ok_group(o, a, d->>'group_id') and (not helper or coalesce(d->>'by_id' = me, false)));
  elsif c = 'sessions' then
    return public.murtaqa_ok_group(o, a, d->>'group_id') and not (del and helper);
  elsif c = 'circles' then   -- الحلقة نفسها لصفات ناديها؛ والتي لا نادي لها للإدارة والمتابع المركزي
    return a->'roles' ?| array['club_manager', 'club_followup', 'module_lead', 'quran_head'] and coalesce(a->>'club_id', '') <> '' and coalesce(a->>'club_id' = d->>'club_id', false);
  elsif c = 'living' then   -- المعايشة: لمن في نطاقه الفوج
    return public.murtaqa_ok_group(o, a, d->>'group_id');
  elsif c = 'skips' then   -- حصّة لم تنعقد: لمن يسجّل حصص الفوج أو الحلقة
    return case when d ? 'circle_id' then public.murtaqa_ok_circle(o, a, d->>'circle_id') else public.murtaqa_ok_group(o, a, d->>'group_id') end;
  elsif c in ('students', 'circle_sessions') then
    return public.murtaqa_ok_circle(o, a, d->>'circle_id');
  elsif c in ('followups', 'member_notes') then
    select data->>'group_id' into g from public.docs where org = o and path = 'members/' || (d->>'member_id');
    return public.murtaqa_ok_group(o, a, g)
      or exists (select 1 from public.docs where org = o and path = 'tasks/' || (d->>'task_id') and data->>'assignee_id' = me and data->>'member_id' = d->>'member_id');
  elsif c = 'monthly_notes' then
    return case when d ? 'group_id' then public.murtaqa_ok_group(o, a, d->>'group_id') else public.murtaqa_ok_club(o, a, d->>'club_id') end;
  elsif c = 'tasks' then
    return coalesce(d->>'assignee_id' = me, false) or coalesce(d->>'by_id' = me, false) or public.murtaqa_ok_group(o, a, d->>'group_id')
      or (coalesce(d->>'club_id', '') <> '' and public.murtaqa_ok_club(o, a, d->>'club_id'));
  elsif c = 'lessons' then
    return not del or public.murtaqa_ok_club(o, a, d->>'club_id');   -- لقاء المدرسة مشترك: يؤشّر فيه كلّ نادٍ حضور متكوّنيه
  elsif c in ('cell_reports', 'club_evals') then
    return a->'roles' ?| array['club_manager', 'club_followup'] and public.murtaqa_ok_club(o, a, d->>'club_id');
  elsif c = 'activities' and a->'roles' ? 'awtad_lead' then return true;
  elsif c = 'office_cfg' then return public.murtaqa_ok_club(o, a, k);
  elsif c = 'sab_weeks' then   -- مادّة الأسبوع لكلّ النوادي: للإدارة والمتابع المركزي (أعلاه)، ومسؤول المشروع الذي لا يتبع ناديًا
    return coalesce(a->'roles' ? 'module_lead' and coalesce(a->>'club_id', '') = '' and a->'modules' ? 'sabili', false);
  elsif c in ('sab_places', 'sab_visits', 'sab_team') then   -- لا تُكتب بلا نادٍ
    return coalesce(d->>'club_id', '') <> '' and public.murtaqa_ok_club(o, a, d->>'club_id') and (c <> 'sab_team' or k = d->>'club_id');
  end if;
  return public.murtaqa_ok_club(o, a, d->>'club_id') or coalesce(d->>'by_id' = me, false);
end $$;

-- الحارس: يعمل بصفة الطالب نفسه، فلا يعترض دوالّ الخادم. ويفحص ما كان وما سيكون
create or replace function public.murtaqa_rules() returns trigger
language plpgsql set search_path = public as $$
begin
  if current_user in ('authenticated', 'anon') then
    if (tg_op <> 'DELETE' and not public.murtaqa_may(new.org, new.path, new.data))
       or (tg_op <> 'INSERT' and not public.murtaqa_may(old.org, old.path, old.data, tg_op = 'DELETE')) then
      raise exception 'out of scope' using errcode = '42501'; end if;
    if tg_op = 'UPDATE' then
      if new.org is distinct from old.org or new.path is distinct from old.path then raise exception 'path change' using errcode = '42501'; end if;
      -- المربّي في فوجه: الموعد والمكان وحدهما
      if new.path like 'groups/%' and not public.murtaqa_manages_club(old.org, old.data->>'club_id')
         and jsonb_strip_nulls(new.data - array['meeting_day', 'meeting_time', 'place', 'ram', 'club_name', 'id']) is distinct from jsonb_strip_nulls(old.data - array['meeting_day', 'meeting_time', 'place', 'ram', 'club_name', 'id']) then
        raise exception 'group fields' using errcode = '42501'; end if;
    end if;
  end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists docs_a_rules on public.docs;
create trigger docs_a_rules before insert or update or delete on public.docs for each row execute function public.murtaqa_rules();

-- ---------------------------------------------------------------------
-- القراءة: كلٌّ يقرأ ما في نطاقه، كما تعرضه الشاشات. والمشترك بين النوادي (اللقاءات، الموادّ، الثغور، رزنامة الأنشطة، أسماء الحسابات) يبقى لأعضاء المنظومة.
-- نطاق القارئ يُحسب مرّة واحدة في الطلب لا مرّة لكلّ وثيقة (لذلك تُستدعى داخل select في السياسة)؛ والمفاتيح «المنظومة/المعرّف».
--   all: منظومات يقرأ فيها كلّ شيء · lead: النوادي بصفة قياديّة · clubs: ناديه ونوادي أفواجه
--   groups: أفواج نطاقه · people: أفواج يرى أسماء متربّيها (لاختيار المشاركين، ومطابقة طلبة الحلقة، ومن نُقل من فوج إلى فوج) · circles: حلقاته
create or replace function public.murtaqa_reach(k text) returns text[]
language plpgsql stable security definer set search_path = public as $$
declare me text := auth.uid()::text; r text[] := '{}'; x record; a jsonb; rl jsonb; club text; cl text[]; gl text[];
begin
  if me is null then return r; end if;
  if k = 'all' then
    select coalesce(array_agg(id), '{}') into r from public.orgs where owner = me::uuid;
    if exists (select 1 from public.app_owner where uid = me::uuid) then r := r || 'main'::text; end if;
  end if;
  for x in select org from public.docs where path = 'access/' || me and coalesce(data->>'status', 'active') <> 'suspended' loop
    a := public.murtaqa_my_access(x.org); rl := a->'roles';
    if k = 'all' then
      if rl ?| array['admin', 'followup'] or public.murtaqa_is_admin(x.org) then r := r || x.org; end if;
      continue;
    end if;
    club := nullif(a->>'club_id', '');
    if k = 'lead' then
      if club is not null and rl ?| array['club_manager', 'club_followup', 'module_lead'] then r := r || (x.org || '/' || club); end if;
      continue;
    end if;
    select coalesce(array_agg(g), '{}') into gl from jsonb_array_elements_text(a->'group_ids') g;
    select coalesce(array_agg(distinct c), '{}') into cl from (select club c union select data->>'club_id' from public.docs where org = x.org and path = any (select 'groups/' || g from unnest(gl) g)) z where c <> '';
    if k = 'clubs' then select r || coalesce(array_agg(x.org || '/' || c), '{}') into r from unnest(cl) c;
    elsif k in ('groups', 'people') then
      select r || coalesce(array_agg(x.org || '/' || substr(path, 8)), '{}') into r from public.docs where org = x.org and col = 'groups'
        and (substr(path, 8) = any (gl)
          or (rl ?| array['club_manager', 'club_followup', 'module_lead'] and data->>'club_id' = club)
          or (k = 'people' and ((rl ?| array['mentor', 'assistant', 'activities', 'circle_teacher', 'quran_head'] and data->>'club_id' = any (cl))
            or rl ? 'awtad_lead' or (rl ? 'module_lead' and club is null and a->'modules' ? 'awtad'))));
    elsif k = 'circles' then
      select r || coalesce(array_agg(x.org || '/' || substr(path, 9)), '{}') into r from public.docs where org = x.org and col = 'circles'
        and (coalesce(a->'circle_ids' ? substr(path, 9), false)
          or (rl ?| array['club_manager', 'club_followup', 'module_lead', 'quran_head'] and data->>'club_id' = club)
          or (a->'modules' ? 'zad' and not rl ? 'circle_teacher' and (coalesce(data->>'club_id', '') = '' or data->>'club_id' = club)));
    end if;
  end loop;
  return r;
end $$;
revoke all on function public.murtaqa_reach(text) from public, anon;
grant execute on function public.murtaqa_reach(text) to authenticated;

-- سجلّ المتابعة الفرديّة وملاحظات المتربّي لمن في نطاقه المتربّي وحده
create or replace function public.murtaqa_sees_note(o text, p text, d jsonb) returns boolean
language sql stable security definer set search_path = public as $$ select public.murtaqa_may(o, p, d); $$;
drop policy if exists docs_read on public.docs;
create policy docs_read on public.docs for select to authenticated using (
  case when col in ('followups', 'member_notes') then public.murtaqa_sees_note(org, path, data)
  when col in ('members', 'sessions', 'students', 'circle_sessions', 'visits', 'tasks', 'monthly_notes', 'cell_reports', 'club_evals',
      'office_reports', 'weekly', 'duty_log', 'meetings', 'tg_posts', 'skips', 'living', 'nour_meets', 'nour_marks', 'sab_places', 'sab_visits', 'sab_team', 'joins') then
    org = any ((select public.murtaqa_reach('all'))::text[])
    or case
      when col = 'members' then org || '/' || (data->>'group_id') = any ((select public.murtaqa_reach('people'))::text[])
      when col in ('sessions', 'living', 'joins') then org || '/' || (data->>'group_id') = any ((select public.murtaqa_reach('groups'))::text[])
      when col in ('students', 'circle_sessions') then org || '/' || (data->>'circle_id') = any ((select public.murtaqa_reach('circles'))::text[])
      when col = 'skips' then org || '/' || (data->>'group_id') = any ((select public.murtaqa_reach('groups'))::text[]) or org || '/' || (data->>'circle_id') = any ((select public.murtaqa_reach('circles'))::text[])
      when col = 'visits' then data->>'by_id' = (select auth.uid())::text or org || '/' || (data->>'club_id') = any ((select public.murtaqa_reach('lead'))::text[])
        or org || '/' || (data->>'group_id') = any ((select public.murtaqa_reach('groups'))::text[]) or org || '/' || (data->>'circle_id') = any ((select public.murtaqa_reach('circles'))::text[])
      when col = 'tasks' then ((select auth.uid())::text in (data->>'assignee_id', data->>'by_id') and public.murtaqa_is_member(org)) or org || '/' || (data->>'group_id') = any ((select public.murtaqa_reach('groups'))::text[])
        or org || '/' || (data->>'club_id') = any ((select public.murtaqa_reach('lead'))::text[])
        or (data->>'kind' = 'office' and org || '/' || (data->>'club_id') = any ((select public.murtaqa_reach('clubs'))::text[]))
      when col = 'monthly_notes' and data ? 'group_id' then org || '/' || (data->>'group_id') = any ((select public.murtaqa_reach('groups'))::text[])
      when col = 'meetings' and data->'invitees' @> jsonb_build_array(jsonb_build_object('key', (select auth.uid())::text)) then public.murtaqa_is_member(org)
      else org || '/' || (data->>'club_id') = any ((select public.murtaqa_reach('clubs'))::text[]) or (data->>'by_id' = (select auth.uid())::text and public.murtaqa_is_member(org))
        or (coalesce(data->>'club_id', '') = '' and public.murtaqa_is_member(org)) end
  else public.murtaqa_is_owner(org) or public.murtaqa_is_member(org)
    or path = 'access/' || auth.uid()::text
    or path = 'access_requests/' || auth.uid()::text
    or (col in ('clubs', 'groups') and public.murtaqa_in_org(org))
    or (col = 'visits' and data->>'by_id' = auth.uid()::text) end
);

-- ---------------------------------------------------------------------
-- سجلّ الإدارة: من غيّر الصلاحيات والهيكل، ومن حذف. أسماء الخانات لا قيمها، ويُمحى بعد ستّة أشهر
create table if not exists public.docs_log (
  id bigint generated always as identity primary key,
  org text not null, at timestamptz not null default now(), uid uuid, col text not null, op text not null, label text, fields text[]
);
create index if not exists docs_log_org on public.docs_log (org, at desc);
alter table public.docs_log enable row level security;
revoke all on public.docs_log from public, anon, authenticated;

create or replace function public.murtaqa_audit() returns trigger
language plpgsql security definer set search_path = public as $$
declare d jsonb := case when tg_op = 'DELETE' then old.data else new.data end; f text[]; c text := split_part(case when tg_op = 'DELETE' then old.path else new.path end, '/', 1);
begin
  if auth.uid() is null then return null; end if;
  if tg_op = 'UPDATE' then
    select array_agg(k order by k) into f from (select jsonb_object_keys(old.data || new.data) k) x where old.data->k is distinct from new.data->k;
    if f is null then return null; end if;
  end if;
  insert into public.docs_log (org, uid, col, op, label, fields) values (case when tg_op = 'DELETE' then old.org else new.org end, auth.uid(), c, lower(tg_op),
    left(coalesce(d->>'name', d->>'full_name', d->>'title', d->>'date', ''), 120), f);
  delete from public.docs_log where at < now() - interval '180 days';
  return null;
exception when others then return null;   -- تعذُّر السجلّ لا يمنع العمل
end $$;
drop trigger if exists docs_z_audit_all on public.docs;
create trigger docs_z_audit_all after insert or update on public.docs for each row
  when (new.col in ('access', 'clubs', 'groups', 'config', 'guide', 'staff', 'circles')) execute function public.murtaqa_audit();
drop trigger if exists docs_z_audit_del on public.docs;
create trigger docs_z_audit_del after delete on public.docs for each row
  when (old.col in ('access', 'access_requests', 'clubs', 'groups', 'circles', 'students', 'circle_sessions', 'staff', 'members', 'sessions', 'axes', 'visits', 'activities', 'meetings', 'lessons', 'sab_places', 'sab_visits')) execute function public.murtaqa_audit();

create or replace function public.murtaqa_log(o text, n int default 100) returns jsonb
language plpgsql stable security definer set search_path = public, auth as $$
begin
  if not public.murtaqa_is_admin(o) then raise exception 'admin only' using errcode = '42501'; end if;
  return coalesce((select jsonb_agg(to_jsonb(x)) from (
    select l.at, l.col, l.op, l.label, l.fields, coalesce(a.data->>'name', a.data->>'account_name', u.raw_user_meta_data->>'name', 'حساب محذوف') as who
    from public.docs_log l left join public.docs a on a.org = l.org and a.path = 'access/' || l.uid::text left join auth.users u on u.id = l.uid
    where l.org = o order by l.at desc, l.id desc limit least(greatest(n, 1), 300)) x), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------
-- تذكير يوم الحصّة: يستدعي دالّة الإشعارات مرّة كلّ صباح (الجدولة في آخر الملفّ حيث تتوفّر pg_cron)
create or replace function public.murtaqa_remind() returns void
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return; end if;
  perform net.http_post(url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push', body := '{"type":"remind"}'::jsonb,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s), timeout_milliseconds := 20000);
end $$;

revoke all on function public.murtaqa_ok_group(text, jsonb, text), public.murtaqa_ok_club(text, jsonb, text), public.murtaqa_ok_circle(text, jsonb, text), public.murtaqa_may(text, text, jsonb, boolean),
  public.murtaqa_rules(), public.murtaqa_sees_note(text, text, jsonb), public.murtaqa_audit(), public.murtaqa_log(text, int), public.murtaqa_remind() from public, anon, authenticated;
grant execute on function public.murtaqa_may(text, text, jsonb, boolean), public.murtaqa_sees_note(text, text, jsonb), public.murtaqa_log(text, int) to authenticated;
