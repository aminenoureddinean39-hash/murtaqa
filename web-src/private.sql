-- =====================================================================
--  مُرتقى — البيانات الشخصيّة في جدول مستقلّ
--  يُنفَّذ بعد seat_email.sql (ويمكن إعادة تنفيذه دون ضرر).
--  الهاتف وهاتف الوليّ والعنوان وتاريخ الميلاد وبريد الأشخاص لا تبقى في docs التي يقرؤها أعضاء المنظومة،
--  بل تُنقل إلى docs_private التي لا يقرؤها أحد مباشرة، وتُسلَّم بدالّة واحدة لمن يحقّ له:
--    • المنتسب: مربّي فوجه ومساعده، ورئيس ناديه، وإدارة المنظومة.
--    • طالب الحلقة القرآنيّة: معلّم حلقته، ورئيس ناديها، وإدارة المنظومة.
--    • المربّي (بطاقته وحسابه): هو نفسه، ورئيس ناديه، وإدارة المنظومة.
--    • متكوّن مدرسة الرواحل: رئيس ناديه ومسؤول التكوين فيه، ومسؤول مشروعها، وإدارة المنظومة.
--    • طالب مركز النور ومؤطّره: رئيس نادي المركز، ومسؤول مشروعه، وإدارة المنظومة.
--    • بطاقة النشاط (هواتف المؤطّرين ومن هو من خارج الأفواج): من يُعدّ البطاقة في ناديها، وإدارة المنظومة.
--    • صاحب طلب الانضمام: هو نفسه، وإدارة المنظومة.
--  ويُمنع في القاعدة نقل منتسب أو مربٍّ أو فوج إلى نطاق آخر لمن لا يدير النطاقين، حتى لا يُتوصَّل بالنقل إلى بياناته.
-- =====================================================================
create table if not exists public.docs_private (
  org text not null, path text not null,
  data jsonb not null default '{}'::jsonb check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 40000),
  updated_at timestamptz not null default now(), updated_by uuid,
  primary key (org, path)
);
alter table public.docs_private drop constraint if exists docs_private_data_check;
alter table public.docs_private add constraint docs_private_data_check check (jsonb_typeof(data) = 'object' and pg_column_size(data) < 40000);
alter table public.docs_private enable row level security;
revoke all on public.docs_private from public, anon, authenticated;

create or replace function public.murtaqa_private_keys(c text) returns text[]
language sql immutable set search_path = public as $$
  select case c
    when 'members' then array['phone', 'guardian_phone', 'address', 'birth_date']
    when 'joins' then array['phone', 'guardian_phone', 'address', 'birth_date']
    when 'circles' then array['email', 'email_old']
    when 'students' then array['guardian_phone', 'birth_date']
    when 'staff' then array['phone', 'email', 'invited']
    when 'trainees' then array['phone']
    when 'campers' then array['phone']
    when 'center_staff' then array['phone']
    when 'activities' then array['contacts']
    when 'access' then array['email']
    when 'access_requests' then array['email']
  end;
$$;

-- صفات المستخدم الحاليّ في المنظومة (لا شيء للموقوف)
create or replace function public.murtaqa_my_access(o text) returns jsonb
language sql stable security definer set search_path = public as $$
  select jsonb_build_object('club_id', data->>'club_id',
      'group_ids', case when jsonb_typeof(data->'group_ids') = 'array' then data->'group_ids' else '[]'::jsonb end,
      -- الحلقات تُحسب لمعلّم الحلقة وحده
      'circle_ids', case when jsonb_typeof(data->'circle_ids') = 'array' and jsonb_typeof(data->'roles') = 'array' and data->'roles' ? 'circle_teacher' then data->'circle_ids' else '[]'::jsonb end,
      'modules', case when jsonb_typeof(data->'modules') = 'array' then data->'modules' else '[]'::jsonb end,
      'roles', case when jsonb_typeof(data->'roles') = 'array' and data->'roles' <> '[]'::jsonb then data->'roles'
        else jsonb_build_array(coalesce(data->>'role', 'mentor')) end)
  from public.docs where org = o and path = 'access/' || auth.uid()::text and coalesce(data->>'status', 'active') <> 'suspended';
$$;

-- هل يحقّ للمستخدم الحاليّ أن يرى البيانات الشخصيّة لهذه الوثيقة؟
create or replace function public.murtaqa_can_private(o text, p text, d jsonb) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare me text := auth.uid()::text; c text := split_part(p, '/', 1); a jsonb; club text; mine boolean; proj text;
begin
  if me is null then return false; end if;
  if public.murtaqa_is_admin(o) then return true; end if;
  if c in ('access', 'access_requests') and p = c || '/' || me then return true; end if;
  a := public.murtaqa_my_access(o);
  if a is null or d is null then return false; end if;
  if c = 'staff' and d->>'account_id' = me then return true; end if;
  if c = 'staff' and d->>'role' = 'مساعد المربّي' and a->'roles' ? 'mentor' and coalesce(a->'group_ids' ? (d->>'group_id'), false) then return true; end if;
  if c in ('members', 'joins') and a->'roles' ?| array['mentor', 'assistant'] and coalesce(a->'group_ids' ? (d->>'group_id'), false) then return true; end if;
  if c = 'students' and coalesce(a->'circle_ids' ? (d->>'circle_id'), false) then return true; end if;
  -- بريد معلّم الحلقة: لمن يعدّل الحلقة نفسها
  if c = 'circles' then return a->'roles' ? 'followup' or (a->'roles' ?| array['club_manager', 'club_followup', 'module_lead', 'quran_head']
    and coalesce(a->>'club_id', '') <> '' and coalesce(a->>'club_id' = d->>'club_id', false)); end if;
  -- مدير المدرسة القرآنيّة: هواتف طلبة حلقات ناديه وحدها
  if c = 'students' and a->'roles' ? 'quran_head' and coalesce(a->>'club_id', '') <> ''
    and coalesce(a->>'club_id' = (select data->>'club_id' from public.docs where org = o and path = 'circles/' || (d->>'circle_id')), false) then return true; end if;
  if c in ('trainees', 'campers', 'center_staff', 'activities') then
    if c = 'activities' and d->>'by_id' = me then return true; end if;
    if c in ('trainees', 'activities') then club := d->>'club_id';
    else select data->>'club_id' into club from public.docs where org = o and path = 'centers/' || (d->>'center_id'); end if;
    proj := case c when 'trainees' then 'rawahil' when 'activities' then d->>'project' else 'nour' end;
    mine := coalesce(a->>'club_id', '') <> '' and coalesce(club = a->>'club_id', false);
    return (mine and (a->'roles' ? 'club_manager' or (c = 'trainees' and a->'roles' ? 'training') or (c = 'activities' and a->'roles' ? 'activities')))
      or (a->'roles' ? 'module_lead' and coalesce(a->'modules' ? proj, false) and (mine or coalesce(a->>'club_id', '') = ''))
      or (c = 'activities' and coalesce(proj = 'awtad', false) and a->'roles' ? 'awtad_lead');
  end if;
  if not a->'roles' ? 'club_manager' or coalesce(a->>'club_id', '') = '' then return false; end if;
  if c = 'access' then club := d->>'club_id';
  elsif c = 'students' then select data->>'club_id' into club from public.docs where org = o and path = 'circles/' || (d->>'circle_id');
  elsif c in ('members', 'joins', 'staff') then
    select data->>'club_id' into club from public.docs where org = o and path = 'groups/' || (d->>'group_id');
  end if;
  return coalesce(club = a->>'club_id', false);
end $$;

-- هل يدير المستخدم الحاليّ هذا النادي؟ (الإدارة، والمتابع المركزي، ورئيس النادي ومتابعه) — كقاعدة canManageGroup في التطبيق
create or replace function public.murtaqa_manages_club(o text, club text) returns boolean
language plpgsql stable security definer set search_path = public as $$
declare a jsonb;
begin
  if public.murtaqa_is_admin(o) then return true; end if;
  a := public.murtaqa_my_access(o);
  if a is null then return false; end if;
  return a->'roles' ? 'followup'
    or (a->'roles' ?| array['club_manager', 'club_followup'] and coalesce(a->>'club_id', '') <> '' and coalesce(a->>'club_id' = club, false));
end $$;
create or replace function public.murtaqa_manages_group(o text, gid text) returns boolean
language sql stable security definer set search_path = public as $$
  select public.murtaqa_manages_club(o, (select data->>'club_id' from public.docs where org = o and path = 'groups/' || gid));
$$;

-- (أ) حارس النقل: يعمل بصفة الطالب نفسه، فيميّز طلب المستخدم من عمل دوالّ الخادم
create or replace function public.murtaqa_guard() returns trigger
language plpgsql set search_path = public as $$
declare usr boolean := current_user in ('authenticated', 'anon');
  c text := split_part(case when tg_op = 'DELETE' then old.path else new.path end, '/', 1);  -- عمود col محسوب، ولا قيمة له قبل الحفظ
begin
  if usr and tg_op = 'UPDATE' then
    if c = 'groups' and new.data->>'club_id' is distinct from old.data->>'club_id'
       and not (public.murtaqa_manages_club(old.org, old.data->>'club_id') and public.murtaqa_manages_club(old.org, new.data->>'club_id')) then
      raise exception 'group move' using errcode = '42501'; end if;
    if c = 'centers' and new.data->>'club_id' is distinct from old.data->>'club_id' and not public.murtaqa_manages_club(old.org, old.data->>'club_id') then
      raise exception 'center move' using errcode = '42501'; end if;
    if c in ('members', 'staff') and new.data->>'group_id' is distinct from old.data->>'group_id'
       and not (public.murtaqa_manages_group(old.org, old.data->>'group_id') and public.murtaqa_manages_group(old.org, new.data->>'group_id')) then
      raise exception 'member move' using errcode = '42501'; end if;
    if c = 'staff' and new.data->>'account_id' is distinct from old.data->>'account_id' and not public.murtaqa_is_admin(old.org) then
      raise exception 'seat account' using errcode = '42501'; end if;
  elsif usr and tg_op = 'DELETE' then
    if c = 'groups' and not public.murtaqa_is_admin(old.org) then raise exception 'group delete' using errcode = '42501'; end if;
    -- مساعد لم يُربط بحساب: يزيله مربّيه أيضًا، وقواعد الكتابة (murtaqa_may) تتحقّق من فوجه
    if c in ('members', 'staff') and not public.murtaqa_manages_group(old.org, old.data->>'group_id')
       and not (c = 'staff' and coalesce(old.data->>'role' = 'مساعد المربّي', false) and coalesce(old.data->>'account_id', '') = '') then
      raise exception 'member delete' using errcode = '42501'; end if;
  end if;
  if tg_op = 'DELETE' then return old; end if;
  if public.murtaqa_private_keys(c) is not null then
    new.data := new.data - '_sys';
    if not usr then new.data := new.data || '{"_sys": 1}'::jsonb; end if;
  end if;
  return new;
end $$;

-- (ب) العزل: ينزع البيانات الشخصيّة من الوثيقة ويضعها في الجدول الخاصّ إن كان الكاتب ممّن يحقّ له
--   _pii: المجموعة كاملة (التطبيق الحاليّ)؛ والمفاتيح الصريحة: إضافة وتغيير بلا محو (نسخة قديمة أو دالّة في الخادم)
create or replace function public.murtaqa_split() returns trigger
language plpgsql security definer set search_path = public as $$
declare ks text[] := public.murtaqa_private_keys(split_part(new.path, '/', 1)); sys boolean; pii jsonb; plain jsonb; cur jsonb; ok boolean; full_set boolean; ph jsonb; ps jsonb;
begin
  if ks is null then return new; end if;
  -- بطاقة النشاط: الهواتف داخل قائمتَي المشاركين والمؤطّرين تُجمع في مفتاح واحد (contacts) ثمّ تُنزع منهما
  if new.path like 'activities/%' then
    if jsonb_typeof(new.data->'participants') = 'array' and jsonb_path_exists(new.data, '$.participants[*].gphone') then
      select jsonb_object_agg(x->>'k', x->>'gphone') filter (where coalesce(x->>'gphone', '') <> '' and x ? 'k' and not x ? 'pid'), jsonb_agg(x - 'gphone' order by i)
        into ph, ps from jsonb_array_elements(new.data->'participants') with ordinality t(x, i);
      new.data := jsonb_set(new.data, '{participants}', ps);
    end if;
    ps := null;
    if jsonb_typeof(new.data->'staff') = 'array' and jsonb_path_exists(new.data, '$.staff[*].phone') then
      declare sp jsonb; begin
        select jsonb_object_agg(x->>'name', x->>'phone') filter (where coalesce(x->>'phone', '') <> '' and x ? 'name'), jsonb_agg(x - 'phone' order by i)
          into sp, ps from jsonb_array_elements(new.data->'staff') with ordinality t(x, i);
        new.data := jsonb_set(new.data, '{staff}', ps); ps := sp;
      end;
    end if;
    if (ph is not null or ps is not null) and not new.data ? 'contacts' and not coalesce(new.data->'_pii' ? 'contacts', false) then
      new.data := new.data || jsonb_build_object('contacts', jsonb_strip_nulls(jsonb_build_object('p', ph, 's', ps))::text);
    end if;
  end if;
  sys := new.data ? '_sys';
  pii := new.data->'_pii';
  select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into plain from jsonb_each(new.data)
    where key = any(ks) and value not in ('null'::jsonb, '""'::jsonb);
  if jsonb_typeof(pii) = 'object' then
    select coalesce(jsonb_object_agg(key, value), '{}'::jsonb) into pii from jsonb_each(pii)
      where key = any(ks) and jsonb_typeof(value) = 'string' and value <> '""'::jsonb;
  else pii := null; end if;
  new.data := new.data - ks - '_pii' - '_sys';
  -- من لا يرى هاتف السجلّ لا ينقله إلى ناديه ولا ينسبه إلى نفسه ليراه
  if not sys and split_part(new.path, '/', 1) in ('trainees', 'campers', 'center_staff', 'activities') then
    select data into cur from public.docs where org = new.org and path = new.path;
    if cur is not null and (cur->'club_id', cur->'center_id', cur->'by_id', cur->'project') is distinct from (new.data->'club_id', new.data->'center_id', new.data->'by_id', new.data->'project')
       and exists (select 1 from public.docs_private where org = new.org and path = new.path)
       and not public.murtaqa_can_private(new.org, new.path, cur) and not coalesce(public.murtaqa_my_access(new.org)->'roles' ? 'followup', false) then
      raise exception 'contact move' using errcode = '42501'; end if;
    cur := null;
  end if;
  full_set := pii is not null or (sys and coalesce(current_setting('murtaqa.sync', true), '') = 'on');
  if not full_set and plain = '{}'::jsonb then return new; end if;
  ok := sys;
  if not ok then
    select data into cur from public.docs where org = new.org and path = new.path;
    ok := public.murtaqa_can_private(new.org, new.path, new.data) and (cur is null or public.murtaqa_can_private(new.org, new.path, cur));
  end if;
  if not ok then return new; end if;
  if pii is null then pii := plain; end if;
  if full_set and pii = '{}'::jsonb then
    delete from public.docs_private where org = new.org and path = new.path;
  else
    insert into public.docs_private as t (org, path, data, updated_by) values (new.org, new.path, pii, auth.uid())
      on conflict (org, path) do update set data = case when full_set then excluded.data else t.data || excluded.data end,
        updated_at = now(), updated_by = excluded.updated_by;
  end if;
  return new;
end $$;

create or replace function public.murtaqa_private_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.docs_private where org = old.org and path = old.path;
  return null;
end $$;

-- الأسماء مقصودة: المشغّلات تعمل بترتيب أسمائها
drop trigger if exists docs_a_guard on public.docs;
create trigger docs_a_guard before insert or update or delete on public.docs for each row execute function public.murtaqa_guard();
drop trigger if exists docs_b_split on public.docs;
create trigger docs_b_split before insert or update on public.docs for each row execute function public.murtaqa_split();
drop trigger if exists docs_private_gone on public.docs;
create trigger docs_private_gone after delete on public.docs for each row execute function public.murtaqa_private_gone();

-- القراءة: {المسار: بياناته الشخصيّة} لما يحقّ للمستخدم وحده
create or replace function public.murtaqa_private(o text, c text, p text default null) returns jsonb
language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_object_agg(v.path, v.data), '{}'::jsonb)
  from public.docs_private v join public.docs d on d.org = v.org and d.path = v.path
  where v.org = o and d.col = c and (p is null or v.path = p) and public.murtaqa_can_private(o, d.path, d.data);
$$;

revoke all on function public.murtaqa_private_keys(text), public.murtaqa_my_access(text), public.murtaqa_can_private(text, text, jsonb),
  public.murtaqa_manages_club(text, text), public.murtaqa_manages_group(text, text), public.murtaqa_guard(), public.murtaqa_split(),
  public.murtaqa_private_gone(), public.murtaqa_private(text, text, text) from public, anon, authenticated;
grant execute on function public.murtaqa_private_keys(text), public.murtaqa_manages_club(text, text), public.murtaqa_manages_group(text, text),
  public.murtaqa_private(text, text, text) to authenticated;

-- نقل الموجود: يكفي أن تُحفظ الوثيقة كما هي ليعزلها المشغّل
update public.docs set data = data where col in ('members', 'students', 'staff', 'access', 'access_requests', 'trainees', 'campers', 'center_staff')
  and data ?| public.murtaqa_private_keys(col);
update public.docs set data = data where col = 'activities'
  and (jsonb_path_exists(data, '$.participants[*].gphone') or jsonb_path_exists(data, '$.staff[*].phone') or data ? 'contacts');
