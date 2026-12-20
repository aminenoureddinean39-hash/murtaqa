-- =====================================================================
--  مُرتقى — رابط الدعوة الخاصّ بمقعد المربّي أو مساعده في فوجه
--  يُنفَّذ بعد orgs.sql. من فتح الرابط وسجّل رُبط حسابه بالمقعد نفسه:
--  اسمه الرسميّ ما سجّلته الإدارة، وصفته وفوجه وناديه من المقعد، دون انتظار قبول.
--  الرموز في جدول خاصّ لا يقرؤه الأعضاء.
-- =====================================================================
create table if not exists public.org_seats (
  code     text primary key check (code ~ '^[A-Z0-9]{10,16}$'),
  org      text not null,
  staff_id text not null,
  by_uid   uuid, at timestamptz not null default now(),
  unique (org, staff_id)
);
alter table public.org_seats enable row level security;
revoke all on public.org_seats from anon, authenticated;

-- الإدارة: رمز جديد لمقعد (يُبطل السابق)
create or replace function public.murtaqa_seat_code(o text, staff text) returns text
language plpgsql security definer set search_path = public as $$
declare c text; s jsonb;
begin
  if not public.murtaqa_is_admin(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  select data into s from public.docs where org = o and path = 'staff/' || staff;
  if s is null then raise exception 'no seat' using errcode = '23514'; end if;
  if coalesce(s->>'account_id', '') <> '' then raise exception 'taken' using errcode = '23514'; end if;
  c := public.murtaqa_rand(12, 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789');
  insert into public.org_seats (code, org, staff_id, by_uid) values (c, o, staff, auth.uid())
    on conflict (org, staff_id) do update set code = excluded.code, by_uid = excluded.by_uid, at = now();
  return c;
end $$;

-- صاحب الرابط: يُربط حسابه بالمقعد
create or replace function public.murtaqa_claim_seat(o text, code text) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); r record; s jsonb; g jsonb; a jsonb; u record; role text; rs jsonb; gs jsonb;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select * into r from public.org_seats where org = o and org_seats.code = upper(trim(murtaqa_claim_seat.code));
  if r.code is null then return jsonb_build_object('error', 'code'); end if;
  select data into s from public.docs where org = o and path = 'staff/' || r.staff_id;
  if s is null then delete from public.org_seats where org_seats.code = r.code; return jsonb_build_object('error', 'code'); end if;
  if coalesce(s->>'account_id', '') not in ('', me::text) then return jsonb_build_object('error', 'taken'); end if;
  select data into g from public.docs where org = o and path = 'groups/' || (s->>'group_id');
  select email, raw_user_meta_data->>'name' nm into u from auth.users where id = me;
  role := case when s->>'role' = 'مساعد المربّي' then 'assistant' else 'mentor' end;
  select data into a from public.docs where org = o and path = 'access/' || me::text;
  if a is null then
    a := jsonb_build_object('role', role, 'roles', jsonb_build_array(role), 'group_ids', jsonb_build_array(s->>'group_id'),
      'modules', '["manhal"]'::jsonb, 'status', 'active');
  else
    rs := coalesce(a->'roles', jsonb_build_array(coalesce(a->>'role', 'mentor')));
    if not rs ? role then rs := rs || jsonb_build_array(role); end if;
    gs := coalesce(a->'group_ids', '[]'::jsonb);
    if not gs ? (s->>'group_id') then gs := gs || jsonb_build_array(s->>'group_id'); end if;
    a := a || jsonb_build_object('roles', rs, 'group_ids', gs);
  end if;
  a := jsonb_strip_nulls(a || jsonb_build_object('name', s->>'name', 'account_name', u.nm, 'email', lower(u.email),
    'club_id', coalesce(a->>'club_id', g->>'club_id'), 'updated', to_char(now(), 'YYYY-MM-DD')));
  insert into public.docs (org, path, data) values (o, 'access/' || me::text, a)
    on conflict (org, path) do update set data = excluded.data;
  update public.docs set data = data || jsonb_build_object('account_id', me::text) where org = o and path = 'staff/' || r.staff_id;
  delete from public.docs where org = o and path = 'access_requests/' || me::text;
  delete from public.org_seats where org_seats.code = r.code;
  return jsonb_build_object('id', o, 'name', coalesce((select name from public.orgs where id = o), 'المنظومة'),
    'seat', s->>'name', 'group', g->>'name');
end $$;

revoke execute on function public.murtaqa_seat_code(text, text), public.murtaqa_claim_seat(text, text) from public, anon;
grant execute on function public.murtaqa_seat_code(text, text), public.murtaqa_claim_seat(text, text) to authenticated;
