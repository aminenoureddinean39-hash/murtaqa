-- =====================================================================
--  مُرتقى — حساب المتربّي (لمستويَي رواسي ورسوخ وحدهما)
--  يُنفَّذ بعد rules.sql (ويمكن إعادة تنفيذه دون ضرر).
--  المتربّي ليس عضوًا في المنظومة: لا وثيقة access له، فلا يقرأ من docs شيئًا ولا يكتب فيها.
--  كلّ ما يصله تسلّمه إيّاه murtaqa_mine وحدها: وِرده، وحضوره، وموعد لقاء فوجه، وما كتبه له مربّيه.
--  والجداول هنا مغلقة، لا يُتوصَّل إليها إلّا بالدوالّ.
--    • رابط المتربّي: يعطيه مربّي الفوج أو من يدير ناديه، بعد تأكيد موافقة الوليّ؛ ويُستعمل مرّة واحدة.
--    • الوِرد: يملؤه المتربّي يومًا بيوم، ثمّ يرسله، ثمّ يراجعه مربّيه أو يعيده بملاحظة.
--    • رئيس النادي ومتابعه: نسبٌ على مستوى الفوج ومن يحتاج متابعة، بلا تفاصيل الأيّام.
-- =====================================================================
create table if not exists public.member_links (
  org text not null, member_id text not null,
  code text unique check (code ~ '^[A-Z0-9]{12}$'), code_at timestamptz,
  uid uuid references auth.users (id) on delete cascade, linked_at timestamptz,
  guardian boolean not null check (guardian), by_uid uuid, at timestamptz not null default now(),
  primary key (org, member_id)
);
create unique index if not exists member_links_uid on public.member_links (org, uid) where uid is not null;
create index if not exists member_links_who on public.member_links (uid);
create table if not exists public.member_wards (
  org text not null, member_id text not null, week_end date not null,
  uid uuid not null references auth.users (id) on delete cascade,
  ward jsonb not null default '{}'::jsonb check (jsonb_typeof(ward) = 'object' and pg_column_size(ward) < 4000),
  status text not null default 'draft' check (status in ('draft', 'sent', 'returned', 'reviewed')),
  note text check (length(note) <= 600), sent_at timestamptz, reviewed_at timestamptz, reviewed_by uuid,
  updated_at timestamptz not null default clock_timestamp(),
  primary key (org, member_id, week_end)
);
create index if not exists member_wards_uid on public.member_wards (uid);
-- المطلوب من متربّي الفوج: نصّ واحد يكتبه المربّي ويظهر لهم
create table if not exists public.member_asks (
  org text not null, group_id text not null, txt text not null check (length(txt) between 1 and 600), by_uid uuid, at timestamptz not null default now(),
  primary key (org, group_id)
);
alter table public.member_links enable row level security;
alter table public.member_wards enable row level security;
alter table public.member_asks enable row level security;
revoke all on public.member_links, public.member_wards, public.member_asks from public, anon, authenticated;

-- آخر يوم في أسبوع المحاسبة: يوم اللقاء الآتي (واليومُ منه)، والجمعة لفوج لم يُضبط يومه
create or replace function public.murtaqa_week_end(d text, ref date) returns date
language sql immutable set search_path = public as $$
  select ref + ((coalesce((select i from unnest(array['احد', 'ثنين', 'ثلاث', 'اربع', 'خميس', 'جمع', 'سبت']) with ordinality t(w, n), lateral (select (n - 1)::int i) z
    where strpos(translate(coalesce(d, ''), 'أإآ', 'ااا'), w) > 0 order by strpos(translate(d, 'أإآ', 'ااا'), w) limit 1), 5)
    - extract(dow from ref)::int + 7) % 7);
$$;
create or replace function public.murtaqa_today() returns date
language sql stable set search_path = public as $$ select (now() at time zone 'Africa/Algiers')::date; $$;

-- نسبة الأسبوع من البنود اليوميّة والمئويّة (والمقدَّر لا يدخل فيها، كما في كشف الحصّة)
create or replace function public.murtaqa_ward_pct(w jsonb) returns int
language sql immutable set search_path = public as $$
  select round(100 * avg(case when jsonb_typeof(value) = 'array' then (select count(*) from jsonb_array_elements(value) x where x = 'true'::jsonb) / 7.0
    else coalesce((value->>'p')::numeric, 0) / 100 end))::int
  from jsonb_each(w) where jsonb_typeof(value) in ('array', 'object');
$$;
-- لا يُقبل من الوِرد إلّا شكله: سبعة أيّام، أو نسبة، أو درجة تقدير
create or replace function public.murtaqa_ward_clean(w jsonb) returns jsonb
language plpgsql immutable set search_path = public as $$
declare k text; v jsonb; r jsonb := '{}'; n int := 0;
begin
  if jsonb_typeof(w) is distinct from 'object' then raise exception 'bad ward' using errcode = '23514'; end if;
  for k, v in select key, value from jsonb_each(w) loop
    n := n + 1;
    if n > 20 or k !~ '^[A-Za-z0-9_]{1,40}$' then raise exception 'bad ward' using errcode = '23514'; end if;
    if jsonb_typeof(v) = 'array' and jsonb_array_length(v) = 7 then
      r := r || jsonb_build_object(k, (select jsonb_agg(x in ('true'::jsonb, '1'::jsonb) order by i) from jsonb_array_elements(v) with ordinality t(x, i)));
    elsif jsonb_typeof(v) = 'object' and jsonb_typeof(v->'p') = 'number' then
      r := r || jsonb_build_object(k, jsonb_build_object('p', least(100, greatest(0, round((v->>'p')::numeric)))));
    elsif jsonb_typeof(v) = 'number' then r := r || jsonb_build_object(k, least(10, greatest(0, round(v::numeric))));
    elsif jsonb_typeof(v) <> 'null' then raise exception 'bad ward' using errcode = '23514'; end if;
  end loop;
  return r;
end $$;

-- المتربّي المؤهَّل للحساب: نشط، وفوجه من رواسي أو رسوخ. يعود ببطاقته وبطاقة فوجه
create or replace function public.murtaqa_mb_ok(o text, m text, out mem jsonb, out grp jsonb, out gid text)
language plpgsql stable security definer set search_path = public as $$
begin
  select data into mem from public.docs where org = o and path = 'members/' || m;
  if coalesce(mem->>'status', 'نشط') <> 'نشط' then mem := null; end if;
  gid := mem->>'group_id';
  select data into grp from public.docs where org = o and path = 'groups/' || gid;
  if grp is null or coalesce(grp->>'level', '') not in ('رواسي', 'رسوخ') then mem := null; grp := null; gid := null; end if;
end $$;

-- صلة المستخدم الحاليّ بمتربّي الفوج: review مربّيه ومساعده وإدارة المنظومة · lead من يقود ناديه · لا شيء لغيرهم
create or replace function public.murtaqa_mb_role(o text, g text) returns text
language plpgsql stable security definer set search_path = public as $$
declare a jsonb;
begin
  if auth.uid() is null then return null; end if;
  if public.murtaqa_is_admin(o) then return 'review'; end if;
  a := public.murtaqa_my_access(o);
  if a is null then return null; end if;
  if a->'roles' ?| array['mentor', 'assistant'] and a->'group_ids' ? g then return 'review'; end if;
  if a->'roles' ?| array['followup', 'club_manager', 'club_followup', 'module_lead'] and public.murtaqa_ok_group(o, a, g) then return 'lead'; end if;
  return null;
end $$;
-- من يعطي الرابط ويفكّه: مربّي الفوج (لا مساعده)، ومن يدير ناديه
create or replace function public.murtaqa_mb_issues(o text, g text) returns boolean
language sql stable security definer set search_path = public as $$
  select coalesce(public.murtaqa_manages_group(o, g) or (public.murtaqa_my_access(o)->'roles' ? 'mentor' and public.murtaqa_my_access(o)->'group_ids' ? g), false);
$$;

create or replace function public.murtaqa_member_code(o text, member text, guardian boolean) returns text
language plpgsql security definer set search_path = public as $$
declare c text; x record; g text; b text;
begin
  select data->>'group_id' into g from public.docs where org = o and path = 'members/' || member;
  if g is null or not public.murtaqa_mb_issues(o, g) then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into x from public.murtaqa_mb_ok(o, member);
  if x.mem is null then raise exception 'mb level' using errcode = 'P0001'; end if;
  if guardian is not true then raise exception 'mb guardian' using errcode = 'P0001'; end if;
  -- شرط خدمات الذكاء الاصطناعيّ: لا يُفتح حساب لمن تاريخ ميلاده المسجَّل يدلّ على أنّه دون 18
  select data->>'birth_date' into b from public.docs_private where org = o and path = 'members/' || member;
  if b ~ '^\d{4}-\d{2}-\d{2}$' and b > to_char(now() at time zone 'Africa/Algiers' - interval '18 years', 'YYYY-MM-DD') then raise exception 'mb age' using errcode = 'P0001'; end if;
  if exists (select 1 from public.member_links l where l.org = o and l.member_id = member and l.uid is not null) then raise exception 'mb linked' using errcode = 'P0001'; end if;
  c := public.murtaqa_rand(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
  insert into public.member_links as l (org, member_id, code, code_at, guardian, by_uid) values (o, member, c, now(), true, auth.uid())
    on conflict (org, member_id) do update set code = excluded.code, code_at = now(), by_uid = excluded.by_uid, at = now();
  return c;
end $$;

-- فكّ الحساب عن بطاقة المتربّي: يبقى ما رُوجع من وِرده، ويُحذف ما لم يُرسل
create or replace function public.murtaqa_member_unlink(o text, member text) returns void
language plpgsql security definer set search_path = public as $$
declare g text;
begin
  select data->>'group_id' into g from public.docs where org = o and path = 'members/' || member;
  if g is null or not public.murtaqa_mb_issues(o, g) then raise exception 'forbidden' using errcode = '42501'; end if;
  delete from public.member_links where org = o and member_id = member;
  delete from public.member_wards where org = o and member_id = member and status <> 'reviewed';
end $$;

-- صاحب الرابط: يُربط حسابه ببطاقته. ومن يراجع وِرد الفوج نفسه لا يأخذ الرابط: فتحه من جهازه خطأً
create or replace function public.murtaqa_claim_member(o text, code text) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); r record; x record;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into r from public.member_links l where l.org = o and l.code = upper(trim(murtaqa_claim_member.code)) and l.uid is null for update;
  if r.member_id is null or r.code_at < now() - interval '14 days' then return jsonb_build_object('error', 'code'); end if;
  select * into x from public.murtaqa_mb_ok(o, r.member_id);
  if x.mem is null then return jsonb_build_object('error', 'code'); end if;
  if public.murtaqa_mb_role(o, x.gid) is not null then return jsonb_build_object('error', 'mentor', 'member', x.mem->>'full_name'); end if;
  if exists (select 1 from public.member_links l where l.org = o and l.uid = me) then return jsonb_build_object('error', 'other'); end if;
  update public.member_links l set uid = me, linked_at = now(), code = null, code_at = null where l.org = o and l.member_id = r.member_id;
  return jsonb_build_object('id', o, 'name', coalesce((select name from public.orgs where id = o), 'المنظومة'), 'member', x.mem->>'full_name', 'group', x.grp->>'name');
end $$;

-- صفحة المتربّي: كلّ ما يصله، ولا شيء عن غيره
create or replace function public.murtaqa_mine(o text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare me uuid := auth.uid(); m text; x record; w date; t date := public.murtaqa_today();
begin
  select member_id into m from public.member_links where org = o and uid = me;
  if me is null or m is null then return null; end if;
  select * into x from public.murtaqa_mb_ok(o, m);
  if x.mem is null then return jsonb_build_object('off', true); end if;
  w := public.murtaqa_week_end(x.grp->>'meeting_day', t);
  return jsonb_build_object('name', x.mem->>'full_name', 'group', x.grp->>'name', 'level', x.grp->>'level',
    'club', (select data->>'name' from public.docs where org = o and path = 'clubs/' || (x.grp->>'club_id')),
    'meeting', jsonb_build_object('day', x.grp->>'meeting_day', 'time', x.grp->>'meeting_time', 'place', x.grp->>'place', 'ram', x.grp->'ram'),
    'mentors', (select jsonb_agg(data->>'name' order by path) from public.docs where org = o and col = 'staff' and data->>'group_id' = x.gid and data->>'role' is distinct from 'مساعد المربّي'),
    'config', (select jsonb_build_object('items', data->'items', 'scale', data->'scale', 'hijri', data->'hijri') from public.docs where org = o and path = 'config/ward'),
    'ask', (select jsonb_build_object('txt', txt, 'at', at) from public.member_asks where org = o and group_id = x.gid),
    'today', t, 'week', w,
    'wards', (select coalesce(jsonb_agg(jsonb_build_object('week', week_end, 'ward', ward, 'status', status, 'note', note, 'pct', public.murtaqa_ward_pct(ward)) order by week_end desc), '[]'::jsonb)
      from (select * from public.member_wards where org = o and member_id = m and uid = me order by week_end desc limit 10) z),
    'attendance', (select coalesce(jsonb_agg(jsonb_build_object('date', d, 'state', s) order by d desc), '[]'::jsonb)
      from (select data->>'date' d, data->'rows'->m->>'state' s from public.docs where org = o and col = 'sessions' and data->'rows'->m ? 'state' order by 1 desc limit 12) z));
end $$;

-- حفظ الوِرد (يومًا بيوم)، وإرساله. الأسبوع الجاري والذي قبله وحدهما، وما رُوجع لا يُغيَّر
create or replace function public.murtaqa_mine_save(o text, week date, ward jsonb, send boolean default false) returns jsonb
language plpgsql security definer set search_path = public as $$
declare me uuid := auth.uid(); m text; x record; w date; cur text; r record;
begin
  select member_id into m from public.member_links where org = o and uid = me;
  if me is null or m is null then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into x from public.murtaqa_mb_ok(o, m);
  if x.mem is null then raise exception 'forbidden' using errcode = '42501'; end if;
  w := public.murtaqa_week_end(x.grp->>'meeting_day', public.murtaqa_today());
  if week is null or week > w or week < w - 13 then raise exception 'mb week' using errcode = 'P0001'; end if;
  select status into cur from public.member_wards where org = o and member_id = m and week_end = week for update;
  if cur = 'reviewed' then raise exception 'mb closed' using errcode = 'P0001'; end if;
  insert into public.member_wards as t (org, member_id, week_end, uid, ward, status, sent_at)
    values (o, m, week, me, public.murtaqa_ward_clean(murtaqa_mine_save.ward), case when send then 'sent' else 'draft' end, case when send then now() end)
    on conflict (org, member_id, week_end) do update set ward = excluded.ward, uid = me, updated_at = clock_timestamp(),
      status = case when send then 'sent' else t.status end, sent_at = case when send then now() else t.sent_at end
      where t.status <> 'reviewed'
    returning status, updated_at into r;
  if r.status is null then raise exception 'mb closed' using errcode = 'P0001'; end if;
  return jsonb_build_object('status', r.status, 'pct', public.murtaqa_ward_pct(public.murtaqa_ward_clean(murtaqa_mine_save.ward)));
end $$;

-- صفحة الفوج: للمربّي ما أُرسل إليه، ولمن يقود النادي النسب وحدها
create or replace function public.murtaqa_mb_group(o text, g text) returns jsonb
language plpgsql stable security definer set search_path = public as $$
declare role text := public.murtaqa_mb_role(o, g); grp jsonb; w date; base jsonb;
begin
  if role is null then return null; end if;
  select data into grp from public.docs where org = o and path = 'groups/' || g;
  if coalesce(grp->>'level', '') not in ('رواسي', 'رسوخ') then return null; end if;
  w := public.murtaqa_week_end(grp->>'meeting_day', public.murtaqa_today());
  base := jsonb_build_object('role', role, 'issue', public.murtaqa_mb_issues(o, g), 'week', w,
    'links', (select coalesce(jsonb_object_agg(l.member_id, case when l.uid is not null then 'on' when l.code_at > now() - interval '14 days' then 'code' else 'old' end), '{}'::jsonb)
      from public.member_links l join public.docs d on d.org = o and d.path = 'members/' || l.member_id where l.org = o and d.data->>'group_id' = g));
  if role <> 'review' then return base; end if;
  return base || jsonb_build_object('ask', (select txt from public.member_asks where org = o and group_id = g),
    'wards', (select coalesce(jsonb_agg(jsonb_build_object('member', t.member_id, 'week', t.week_end, 'ward', t.ward, 'status', t.status, 'note', t.note,
        'seen', t.updated_at::text, 'pct', public.murtaqa_ward_pct(t.ward)) order by t.week_end desc), '[]'::jsonb)
      from public.member_wards t join public.docs d on d.org = o and d.path = 'members/' || t.member_id
      where t.org = o and d.data->>'group_id' = g and t.status in ('sent', 'returned', 'reviewed') and t.week_end > w - 35));
end $$;

-- المراجعة: «راجعته» أو «أعده» بملاحظة. seen: النسخة التي رآها المربّي، فإن غيّرها المتربّي بعدها نُبّه إليها
create or replace function public.murtaqa_mb_review(o text, member text, week date, ok boolean, note text, seen text) returns text
language plpgsql security definer set search_path = public as $$
declare g text; t record; n text := nullif(left(trim(coalesce(murtaqa_mb_review.note, '')), 600), '');
begin
  select data->>'group_id' into g from public.docs where org = o and path = 'members/' || member;
  if g is null or public.murtaqa_mb_role(o, g) is distinct from 'review' then raise exception 'forbidden' using errcode = '42501'; end if;
  select * into t from public.member_wards w where w.org = o and w.member_id = member and w.week_end = week for update;
  if t.status is null or t.status not in ('sent', 'reviewed') then return 'gone'; end if;
  if t.updated_at::text is distinct from seen then return 'changed'; end if;
  if not ok and n is null then raise exception 'mb note' using errcode = 'P0001'; end if;
  update public.member_wards w set status = case when ok then 'reviewed' else 'returned' end, note = n, reviewed_at = now(), reviewed_by = auth.uid(), updated_at = clock_timestamp()
    where w.org = o and w.member_id = member and w.week_end = week;
  return 'ok';
end $$;

create or replace function public.murtaqa_mb_ask(o text, g text, txt text) returns void
language plpgsql security definer set search_path = public as $$
declare v text := left(trim(coalesce(murtaqa_mb_ask.txt, '')), 600);
begin
  if public.murtaqa_mb_role(o, g) is distinct from 'review' then raise exception 'forbidden' using errcode = '42501'; end if;
  if v = '' then delete from public.member_asks where org = o and group_id = g; return; end if;
  insert into public.member_asks as t (org, group_id, txt, by_uid) values (o, g, v, auth.uid())
    on conflict (org, group_id) do update set txt = excluded.txt, by_uid = excluded.by_uid, at = now();
end $$;

-- حصيلة الأفواج: كم أرسل، ونسبة الأسبوع المنقضي، ومن لم يرسل أسبوعين متتاليين وله حساب من قبلهما
create or replace function public.murtaqa_mb_summary(o text) returns jsonb
language sql stable security definer set search_path = public as $$
  with g as (select substr(d.path, 8) id, d.data, public.murtaqa_mb_role(o, substr(d.path, 8)) role,
      public.murtaqa_week_end(d.data->>'meeting_day', public.murtaqa_today()) w
    from public.docs d where d.org = o and d.col = 'groups' and d.data->>'level' in ('رواسي', 'رسوخ')
      and exists (select 1 from public.member_links l join public.docs m on m.org = o and m.path = 'members/' || l.member_id where l.org = o and l.uid is not null and m.data->>'group_id' = substr(d.path, 8))),
  l as (select g.id gid, g.w, k.member_id, k.linked_at, m.data->>'full_name' nm from g join public.docs m on m.org = o and m.col = 'members' and m.data->>'group_id' = g.id
      join public.member_links k on k.org = o and k.uid is not null and 'members/' || k.member_id = m.path
    where g.role is not null and coalesce(m.data->>'status', 'نشط') = 'نشط')
  select coalesce(jsonb_agg(jsonb_build_object('id', g.id, 'name', g.data->>'name', 'role', g.role, 'week', g.w,
    'linked', (select count(*) from l where l.gid = g.id),
    'wait', (select count(*) from l join public.member_wards t on t.org = o and t.member_id = l.member_id where l.gid = g.id and t.status = 'sent' and t.week_end > g.w - 35),
    'sent', (select count(*) from l join public.member_wards t on t.org = o and t.member_id = l.member_id where l.gid = g.id and t.status in ('sent', 'reviewed') and t.week_end > g.w - 7),
    'last_sent', (select count(*) from l join public.member_wards t on t.org = o and t.member_id = l.member_id where l.gid = g.id and t.status in ('sent', 'reviewed') and t.week_end > g.w - 14 and t.week_end <= g.w - 7),
    'last_pct', (select round(avg(public.murtaqa_ward_pct(t.ward)))::int from l join public.member_wards t on t.org = o and t.member_id = l.member_id where l.gid = g.id and t.status in ('sent', 'reviewed') and t.week_end > g.w - 14 and t.week_end <= g.w - 7),
    'need', (select coalesce(jsonb_agg(l.nm order by l.nm), '[]'::jsonb) from l where l.gid = g.id and l.linked_at < (g.w - 20)::timestamptz
      and not exists (select 1 from public.member_wards t where t.org = o and t.member_id = l.member_id and t.status in ('sent', 'reviewed') and t.week_end > g.w - 21))
  ) order by g.data->>'name'), '[]'::jsonb) from g where g.role is not null;
$$;

-- حُذفت بطاقة المتربّي: يُحذف معها حسابه في المنظومة ووِرده
create or replace function public.murtaqa_member_gone() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  delete from public.member_links where org = old.org and 'members/' || member_id = old.path;
  delete from public.member_wards where org = old.org and 'members/' || member_id = old.path;
  return null;
end $$;
drop trigger if exists docs_member_gone on public.docs;
create trigger docs_member_gone after delete on public.docs for each row when (old.col = 'members') execute function public.murtaqa_member_gone();

-- منظوماتي (تحلّ محلّ التي في orgs.sql): ويضاف إليها ما أنا متربٍّ فيه؛ mine: لي فيها صفحة متربٍّ
create or replace function public.murtaqa_my_orgs() returns jsonb
language sql stable security definer set search_path = public as $$
  with me as (select auth.uid() u),
  mine as (
    select o.id, 'owner' rel from public.orgs o, me where o.owner = me.u
    union select 'main', 'owner' from public.app_owner, me where uid = me.u
    union select d.org, case when coalesce(d.data->>'status', 'active') = 'suspended' then 'suspended' else 'member' end
      from public.docs d, me where d.path = 'access/' || me.u::text
    union select d.org, 'pending' from public.docs d, me where d.path = 'access_requests/' || me.u::text
    union select l.org, 'mutarabbi' from public.member_links l, me where l.uid = me.u
  ),
  best as (select distinct on (id) id, rel from mine
    order by id, case rel when 'owner' then 0 when 'member' then 1 when 'suspended' then 2 when 'mutarabbi' then 3 else 4 end)
  select coalesce(jsonb_agg(jsonb_build_object(
      'id', b.id, 'rel', b.rel, 'name', coalesce(o.name, 'المنظومة'), 'kind', coalesce(o.kind, 'org'),
      'req', o.req_status, 'req_name', case when b.rel = 'owner' then o.req_name end,
      'admin', public.murtaqa_is_admin(b.id), 'mine', exists (select 1 from mine where mine.id = b.id and mine.rel = 'mutarabbi'))
    order by (coalesce(o.kind, 'org') = 'trial'), o.created_at nulls first), '[]'::jsonb)
  from best b left join public.orgs o on o.id = b.id;
$$;

revoke all on function public.murtaqa_week_end(text, date), public.murtaqa_today(), public.murtaqa_ward_pct(jsonb), public.murtaqa_ward_clean(jsonb), public.murtaqa_mb_ok(text, text),
  public.murtaqa_mb_role(text, text), public.murtaqa_mb_issues(text, text), public.murtaqa_member_gone(),
  public.murtaqa_member_code(text, text, boolean), public.murtaqa_member_unlink(text, text), public.murtaqa_claim_member(text, text), public.murtaqa_mine(text), public.murtaqa_mine_save(text, date, jsonb, boolean),
  public.murtaqa_mb_group(text, text), public.murtaqa_mb_review(text, text, date, boolean, text, text), public.murtaqa_mb_ask(text, text, text), public.murtaqa_mb_summary(text), public.murtaqa_my_orgs() from public, anon, authenticated;
grant execute on function public.murtaqa_member_code(text, text, boolean), public.murtaqa_member_unlink(text, text), public.murtaqa_claim_member(text, text), public.murtaqa_mine(text), public.murtaqa_mine_save(text, date, jsonb, boolean),
  public.murtaqa_mb_group(text, text), public.murtaqa_mb_review(text, text, date, boolean, text, text), public.murtaqa_mb_ask(text, text, text), public.murtaqa_mb_summary(text), public.murtaqa_my_orgs() to authenticated;
