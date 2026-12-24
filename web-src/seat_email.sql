-- =====================================================================
--  مُرتقى — الدخول ببريد المربّي المسجَّل في مقعده
--  يُنفَّذ بعد orgs.sql و seats.sql.
--  تسجّل الإدارة بريد المربّي (أو مساعده) في مقعده بالفوج، فإذا دخل صاحب البريد
--  بحسابه، وكان بريده مؤكَّدًا، رُبط بمقعده تلقائيًّا: اسمه وصفته وفوجه وناديه.
--  الأمان: الدعوة لا تُنشأ إلا من الإدارة (murtaqa_seat_invite)، وتُحفظ في org_invites
--  التي لا يقرؤها الأعضاء ولا يكتبونها؛ فلا يكفي أن يكتب أحدٌ بريده في المقعد ليأخذ صلاحيته.
-- =====================================================================

-- ربط حساب بمقعد (داخليّة: لا يستدعيها المستخدمون مباشرة)
create or replace function public.murtaqa_link_seat(o text, staff text, me uuid) returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare s jsonb; g jsonb; a jsonb; u record; role text; rs jsonb; gs jsonb;
begin
  select data into s from public.docs where org = o and path = 'staff/' || staff;
  if s is null then return jsonb_build_object('error', 'code'); end if;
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
  update public.docs set data = data || jsonb_build_object('account_id', me::text) where org = o and path = 'staff/' || staff;
  delete from public.docs where org = o and path = 'access_requests/' || me::text;
  delete from public.org_seats where org_seats.org = o and org_seats.staff_id = staff;
  return jsonb_build_object('id', o, 'seat', s->>'name', 'group', g->>'name');
end $$;
revoke all on function public.murtaqa_link_seat(text, text, uuid) from public, anon, authenticated;

-- الإدارة: دعوة بريد إلى مقعد (بريد فارغ يُلغي الدعوة)
create or replace function public.murtaqa_seat_invite(o text, staff text, mail text) returns void
language plpgsql security definer set search_path = public as $$
declare s jsonb; m text := lower(trim(coalesce(mail, '')));
begin
  if not public.murtaqa_is_admin(o) then raise exception 'forbidden' using errcode = '42501'; end if;
  select data into s from public.docs where org = o and path = 'staff/' || staff;
  if s is null then raise exception 'no seat' using errcode = '23514'; end if;
  delete from public.org_invites where org = o and data->>'seat' = staff;
  if m = '' then return; end if;
  if m !~ '^[^@\s]+@[^@\s]+\.[^@\s]+$' then raise exception 'bad email' using errcode = '23514'; end if;
  if coalesce(s->>'account_id', '') <> '' then raise exception 'taken' using errcode = '23514'; end if;
  insert into public.org_invites (org, email, data, by_uid) values (o, m, jsonb_build_object('seat', staff), auth.uid())
    on conflict (org, email) do update set data = excluded.data, by_uid = excluded.by_uid, at = now();
end $$;
revoke all on function public.murtaqa_seat_invite(text, text, text) from public, anon;
grant execute on function public.murtaqa_seat_invite(text, text, text) to authenticated;

-- عند كلّ دخول: دعوات البريد، ومنها دعوات المقاعد
create or replace function public.murtaqa_start() returns jsonb
language plpgsql security definer set search_path = public, auth as $$
declare me uuid := auth.uid(); u record; i record;
begin
  if me is null then raise exception 'not signed in' using errcode = '42501'; end if;
  select email, email_confirmed_at, raw_user_meta_data->>'name' nm into u from auth.users where id = me;
  if u.email is not null and u.email_confirmed_at is not null then
    for i in select * from public.org_invites where email = lower(u.email) loop
      if i.data ? 'seat' then
        perform public.murtaqa_link_seat(i.org, i.data->>'seat', me);
      else
        insert into public.docs (org, path, data)
          values (i.org, 'access/' || me::text,
            jsonb_strip_nulls(i.data || jsonb_build_object('name', coalesce(u.nm, split_part(u.email, '@', 1)), 'email', lower(u.email), 'status', 'active')))
          on conflict (org, path) do nothing;
        delete from public.docs where org = i.org and path = 'access_requests/' || me::text;
      end if;
      delete from public.org_invites where org = i.org and email = i.email;
    end loop;
  end if;
  if public.murtaqa_my_orgs() = '[]'::jsonb then perform public.murtaqa_new_trial(); end if;
  return public.murtaqa_my_orgs();
end $$;
