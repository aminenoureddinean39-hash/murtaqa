-- =====================================================================
--  مُرتقى — «نبّه»: ملاحظة من المسؤول إلى من دونه، ورقم الاتّصال الاختياريّ
--  يُنفَّذ بعد member.sql (ويمكن إعادة تنفيذه دون ضرر).
--    alerts/<id>    : لا يقرؤها إلّا كاتبها ومن أُرسلت إليه، ولو كان القارئ من الإدارة.
--    contacts/<uid> : يكتبه صاحبه وحده، ولا يقرؤه غيره إلّا من يحقّ له أن ينبّهه.
--  والتنبيه يمرّ بالتسلسل: الإدارة والمتابع المركزيّ إلى أهل القيادة في النادي، وهؤلاء إلى من في ناديهم، والمربّي إلى مساعده.
--  القاعدة نفسها في التطبيق: alertMay في js/office.js
-- =====================================================================
create or replace function public.murtaqa_rank(r jsonb) returns int
language sql immutable set search_path = public as $$
  select case when r ? 'admin' then 7 when r ? 'followup' then 6 when r ? 'awtad_lead' then 5 when r ? 'club_manager' then 4
    when r ?| array['club_followup', 'module_lead', 'quran_head'] then 3 when r ?| array['mentor', 'circle_teacher', 'secretary', 'activities', 'media', 'sabili_lead', 'training', 'duty'] then 2
    when r ? 'assistant' then 1 else 0 end;
$$;
-- صفات حسابٍ ونواديه كما يقرؤها التطبيق؛ وغير موجود أو موقوف: لا شيء
create or replace function public.murtaqa_acc(o text, who text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('r', x.r, 'club', coalesce(x.data->>'club_id', ''), 'g', x.g, 'clubs',
    coalesce((select jsonb_agg(distinct c) from (select x.data->>'club_id' c
      union all select d.data->>'club_id' from public.docs d where d.org = o and d.path in (select 'groups/' || v from jsonb_array_elements_text(x.g) v)
      union all select d.data->>'club_id' from public.docs d where d.org = o and x.r ? 'circle_teacher' and d.path in (select 'circles/' || v from jsonb_array_elements_text(x.z) v)) q where coalesce(c, '') <> ''), '[]'::jsonb))
  from (select data, case when jsonb_typeof(data->'group_ids') = 'array' then data->'group_ids' else '[]'::jsonb end g,
      case when jsonb_typeof(data->'circle_ids') = 'array' then data->'circle_ids' else '[]'::jsonb end z,
      case when jsonb_typeof(data->'roles') = 'array' and data->'roles' <> '[]'::jsonb then data->'roles' else jsonb_build_array(coalesce(data->>'role', 'mentor')) end r
    from public.docs where org = o and path = 'access/' || who and coalesce(data->>'status', 'active') <> 'suspended') x;
$$;
-- هل للمستخدم الحاليّ أن ينبّه هذا الشخص (ويرى رقمه)؟
create or replace function public.murtaqa_may_alert(o text, who text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me text := auth.uid()::text; f jsonb; t jsonb; rf int; rt int;
begin
  if me is null or coalesce(who, '') in ('', me) then return false; end if;
  f := public.murtaqa_acc(o, me); t := public.murtaqa_acc(o, who);
  if t is null then return false; end if;
  rf := case when public.murtaqa_is_admin(o) then 7 when f is null then 0 else public.murtaqa_rank(f->'r') end; rt := public.murtaqa_rank(t->'r');
  if rt = 0 or rt >= rf then return false; end if;
  if rf >= 6 then
    if rt >= 3 then return true; end if;
    -- نادٍ بلا رئيس ولا متابع: لا أحد بينهما، فيُنبَّه مباشرة
    return not exists (select 1 from public.docs d where d.org = o and d.col = 'access' and coalesce(d.data->>'status', 'active') <> 'suspended'
      and t->'clubs' ? (d.data->>'club_id') and public.murtaqa_acc(o, substr(d.path, 8))->'r' ?| array['club_manager', 'club_followup']);
  end if;
  return coalesce((f->'r' ? 'awtad_lead' and t->'r' ?| array['club_manager', 'activities'])
    or (f->'r' ?| array['club_manager', 'club_followup', 'module_lead'] and f->>'club' <> '' and t->'clubs' ? (f->>'club'))
    or (f->'r' ? 'quran_head' and t->'r' ? 'circle_teacher' and f->>'club' <> '' and t->'clubs' ? (f->>'club'))
    or (f->'r' ? 'module_lead' and f->>'club' = '' and t->'r' ? 'club_manager')
    or (f->'r' ? 'mentor' and t->'r' ? 'assistant' and exists (select 1 from jsonb_array_elements_text(f->'g') v where t->'g' ? v)), false);
end $$;

-- القراءة والكتابة لأصحابها وحدهم: سياسة مقيِّدة تُضاف إلى ما قبلها، ولا تمسّ سائر الوثائق
drop policy if exists docs_alerts on public.docs;
create policy docs_alerts on public.docs as restrictive for all to authenticated using (
  case col when 'alerts' then (select auth.uid())::text in (data->>'to_id', data->>'by_id')
    when 'contacts' then path = 'contacts/' || (select auth.uid())::text or public.murtaqa_may_alert(org, substr(path, 10))
    else true end);

create or replace function public.murtaqa_alerts_guard() returns trigger
language plpgsql set search_path = public as $$
declare me text := auth.uid()::text; d jsonb := case when tg_op = 'DELETE' then old.data else new.data end; mine text[] := array['seen', 'done', 'reply']; nm text;
begin
  if current_user not in ('authenticated', 'anon') then return case when tg_op = 'DELETE' then old else new end; end if;
  if (case when tg_op = 'DELETE' then old.path else new.path end) like 'contacts/%' then
    if (case when tg_op = 'DELETE' then old.path else new.path end) <> 'contacts/' || me then raise exception 'not yours' using errcode = '42501'; end if;
    if tg_op <> 'DELETE' and (coalesce(d->>'phone', '') !~ '^\+?[0-9]{9,15}$' or pg_column_size(d) > 400) then raise exception 'bad phone' using errcode = '42501'; end if;
  elsif tg_op = 'INSERT' then
    if exists (select 1 from public.docs where org = new.org and path = new.path) then return new; end if;   -- حفظٌ على موجود: يحكمه فرع التعديل
    if d->>'by_id' is distinct from me or d ?| mine or coalesce(length(d->>'text'), 0) not between 1 and 1000 or pg_column_size(d) > 6000
      or not public.murtaqa_may_alert(new.org, d->>'to_id') then raise exception 'out of rank' using errcode = '42501'; end if;
    select data->>'name' into nm from public.docs where org = new.org and path = 'access/' || me;   -- الاسم من حسابه لا ممّا كتبه الجهاز
    if nm is not null then new.data := new.data || jsonb_build_object('by_name', nm); end if;
  elsif tg_op = 'UPDATE' then   -- المستلم وحده، وفي ردّه وحده
    if old.data->>'to_id' is distinct from me or (new.data - mine) is distinct from (old.data - mine) or coalesce(length(d->>'reply'), 0) > 500 then raise exception 'reply only' using errcode = '42501'; end if;
  elsif old.data->>'by_id' is distinct from me then raise exception 'not yours' using errcode = '42501'; end if;
  return case when tg_op = 'DELETE' then old else new end;
end $$;
drop trigger if exists docs_b_alerts on public.docs;
drop trigger if exists docs_b_alerts_del on public.docs;
create trigger docs_b_alerts before insert or update on public.docs for each row when (new.path like 'alerts/%' or new.path like 'contacts/%') execute function public.murtaqa_alerts_guard();
create trigger docs_b_alerts_del before delete on public.docs for each row when (old.path like 'alerts/%' or old.path like 'contacts/%') execute function public.murtaqa_alerts_guard();

-- إشعار المستلم حين يُنبَّه، والمرسِل حين تُعالَج ملاحظته
create or replace function public.murtaqa_notify_alert() returns trigger
language plpgsql security definer set search_path = public as $$
declare s text;
begin
  select v into s from public.murtaqa_private where k = 'hook';
  if s is null then return new; end if;
  perform net.http_post(url := 'https://dtuxrhnnwmygwpgqpqih.supabase.co/functions/v1/murtaqa-push',
    body := jsonb_build_object('type', 'alert', 'path', new.path, 'org', new.org, 'op', tg_op),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-murtaqa-hook', s), timeout_milliseconds := 8000);
  return new;
exception when others then return new;
end $$;
drop trigger if exists docs_notify_alert_ins on public.docs;
drop trigger if exists docs_notify_alert_upd on public.docs;
create trigger docs_notify_alert_ins after insert on public.docs for each row when (new.col = 'alerts') execute function public.murtaqa_notify_alert();
create trigger docs_notify_alert_upd after update on public.docs for each row
  when (new.col = 'alerts' and new.data->>'done' is not null and old.data->>'done' is null) execute function public.murtaqa_notify_alert();

-- حذف الحساب يحذف رقمه وتنبيهاته
create or replace function public.murtaqa_user_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.docs where path = 'contacts/' || old.id::text or (col = 'alerts' and old.id::text in (data->>'to_id', data->>'by_id'));
  return old;
end $$;
drop trigger if exists murtaqa_user_gone on auth.users;
create trigger murtaqa_user_gone after delete on auth.users for each row execute function public.murtaqa_user_gone();

revoke all on function public.murtaqa_rank(jsonb), public.murtaqa_acc(text, text), public.murtaqa_may_alert(text, text), public.murtaqa_alerts_guard(), public.murtaqa_notify_alert(), public.murtaqa_user_gone() from public, anon, authenticated;
grant execute on function public.murtaqa_may_alert(text, text) to authenticated;
