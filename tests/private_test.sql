-- اختبار web-src/private.sql على Postgres فعليّ (يشغّله tests/private_test.sh)
\set QUIET 1
\pset tuples_only on
create or replace function t_ok(c boolean, m text) returns void language plpgsql as $$ begin
  if c is not true then raise exception 'FAIL %', m; end if; raise notice 'ok %', m; end $$;
grant execute on function t_ok(boolean, text) to authenticated;
create or replace function t_as(n int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-00000000000' || n, false) $$;
-- 1 مالك، 2 مربّي ف1، 3 مساعد ف1، 4 رئيس ن1، 5 متابع مركزي، 6 أنشطة ن1، 7 متابع ن1، 8 موقوف (مربّي ف1)، 9 رئيس ن2
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) select ('00000000-0000-0000-0000-00000000000' || i)::uuid, 'u' || i || '@x.org', now(), jsonb_build_object('name', 'م' || i) from generate_series(1, 9) i;
insert into public.app_owner select id from auth.users where email = 'u1@x.org';
insert into public.orgs (id, name, owner, kind) select 'main', 'م', id, 'org' from auth.users where email = 'u1@x.org' on conflict do nothing;
insert into public.docs (path, data) values
 ('clubs/n1', '{"name":"ن1"}'), ('clubs/n2', '{"name":"ن2"}'),
 ('groups/f1', '{"name":"ف1","club_id":"n1"}'), ('groups/f2', '{"name":"ف2","club_id":"n2"}'),
 ('members/m1', '{"full_name":"أ","group_id":"f1","phone":"0550","guardian_phone":"0660","address":"ع","birth_date":"2012-01-01","notes":"x"}'),
 ('members/m2', '{"full_name":"ب","group_id":"f2","phone":"0770"}'), ('members/m3', '{"full_name":"ج","group_id":"f1"}'),
 ('staff/s1', '{"name":"م2","group_id":"f1","role":"مربٍّ","phone":"0111","email":"u2@x.org","account_id":"00000000-0000-0000-0000-000000000002"}'),
 ('staff/s2', '{"name":"حر","group_id":"f1","role":"مربٍّ","phone":"0222"}');
insert into public.docs (path, data) select 'access/00000000-0000-0000-0000-00000000000' || x.i, x.d::jsonb || jsonb_build_object('email', 'u' || x.i || '@x.org') from (values
 (2, '{"roles":["mentor"],"group_ids":["f1"],"club_id":"n1"}'), (3, '{"role":"assistant","group_ids":["f1"]}'), (4, '{"roles":["club_manager"],"club_id":"n1"}'),
 (5, '{"roles":["followup"]}'), (6, '{"roles":["activities"],"club_id":"n1"}'), (7, '{"roles":["club_followup"],"club_id":"n1"}'),
 (8, '{"roles":["mentor"],"group_ids":["f1"],"status":"suspended"}'), (9, '{"roles":["club_manager"],"club_id":"n2"}')) x(i, d);
create temp table pre as select path, md5(data::text) h from public.docs;
\i web-src/private.sql
\i web-src/private.sql
select t_ok(not exists (select 1 from public.docs where data ?| array['phone','guardian_phone','address','birth_date','email','_sys','_pii']), 'migration: nothing personal left in docs');
select t_ok((select count(*) from public.docs_private) = 12, 'migration: rows moved');
select t_ok(not exists (select 1 from pre join public.docs d using (path) left join public.docs_private v using (org, path) where md5((d.data || coalesce(v.data, '{}'))::text) <> h), 'migration: public + private = the original, for every document');

set role authenticated;
select t_as(2); select t_ok((select array_agg(k) from jsonb_object_keys(murtaqa_private('main','members')) k) = array['members/m1'], 'mentor: own group only');
select t_ok(murtaqa_private('main','members')->'members/m1'->>'guardian_phone' = '0660', 'mentor: sees guardian phone');
select t_ok(murtaqa_private('main','staff')->'staff/s1'->>'phone' = '0111' and not murtaqa_private('main','staff') ? 'staff/s2', 'mentor: own card only');
select t_ok((select count(*) from jsonb_object_keys(murtaqa_private('main','access'))) = 1, 'mentor: own email only');
select t_as(3); select t_ok(murtaqa_private('main','members') ? 'members/m1' and murtaqa_private('main','staff') = '{}', 'assistant: group members, no staff');
select t_as(4); select t_ok(murtaqa_private('main','members') ? 'members/m1' and not murtaqa_private('main','members') ? 'members/m2' and murtaqa_private('main','staff') ?& array['staff/s1','staff/s2'], 'club head: own club');
select t_as(5); select t_ok(murtaqa_private('main','members') = '{}' and murtaqa_private('main','staff') = '{}', 'central followup: nothing');
select t_as(6); select t_ok(murtaqa_private('main','members') = '{}' and murtaqa_private('main','staff') = '{}', 'activities: nothing');
select t_as(7); select t_ok(murtaqa_private('main','members') = '{}', 'club followup: nothing');
select t_as(8); select t_ok(murtaqa_private('main','members') = '{}', 'suspended mentor: nothing');
select t_as(1); select t_ok((select count(*) from jsonb_object_keys(murtaqa_private('main','members'))) = 2 and (select count(*) from jsonb_object_keys(murtaqa_private('main','access'))) = 8, 'owner: all');

create or replace function pg_temp.denied(q text) returns boolean language plpgsql as $$ begin execute q; return false; exception when insufficient_privilege then return true; end $$;
-- التحايل
select t_as(6);
select t_ok(pg_temp.denied('select * from public.docs_private'), 'table closed to direct reads');
select t_ok(pg_temp.denied('select public.murtaqa_can_private(''main'',''members/m1'',''{"group_id":"f1"}'')'), 'inner function closed');
select t_ok(pg_temp.denied('select public.murtaqa_my_access(''main'')'), 'inner access function closed');
select t_as(9);
select t_ok(pg_temp.denied($q$ update docs set data = data || '{"club_id":"n2"}' where path = 'groups/f1' $q$), 'other head cannot pull a group to his club');
select t_ok(pg_temp.denied($q$ insert into docs (org, path, data) values ('main','groups/f1','{"club_id":"n2"}') on conflict (org, path) do update set data = excluded.data $q$), '... nor by upsert');
select t_ok(pg_temp.denied($q$ update docs set data = data || '{"group_id":"f2"}' where path = 'members/m1' $q$), 'other head cannot pull a member');
select t_ok(pg_temp.denied($q$ delete from docs where path = 'groups/f1' $q$), 'cannot delete a group then recreate it');
select t_ok(pg_temp.denied($q$ delete from docs where path = 'members/m1' $q$), 'cannot delete a member of another club');
select t_as(6);
select t_ok(pg_temp.denied($q$ update docs set data = data || '{"account_id":"00000000-0000-0000-0000-000000000006"}' where path = 'staff/s2' $q$), 'cannot claim a seat by editing it');
update docs set data = data || '{"_sys":1,"phone":"999","_pii":{"phone":"999"}}' where path = 'members/m1';
insert into docs (org, path, data) values ('main','members/m1','{"full_name":"أ","group_id":"f1","_pii":{}}') on conflict (org, path) do update set data = excluded.data;
select t_as(2);
select t_ok(murtaqa_private('main','members')->'members/m1'->>'phone' = '0550', 'outsider save neither changes nor erases');
select t_ok(not (select data ?| array['_sys','_pii','phone'] from docs where path = 'members/m1'), 'no traces in the document');
-- الحفظ المشروع
insert into docs (org, path, data) values ('main','members/m1','{"full_name":"أ","group_id":"f1","_pii":{"phone":"0551","x":"y"}}') on conflict (org, path) do update set data = excluded.data;
select t_ok(murtaqa_private('main','members','members/m1') = '{"members/m1":{"phone":"0551"}}', 'mentor save: full replace, unknown keys dropped');
insert into docs (org, path, data) values ('main','members/m1','{"full_name":"أ","group_id":"f1","phone":null,"address":"ح"}') on conflict (org, path) do update set data = excluded.data;
select t_ok(murtaqa_private('main','members','members/m1') = '{"members/m1":{"phone":"0551","address":"ح"}}', 'old app version: adds, never erases');
insert into docs (org, path, data) values ('main','members/m1','{"full_name":"أ","group_id":"f1","_pii":{}}') on conflict (org, path) do update set data = excluded.data;
select t_ok(murtaqa_private('main','members','members/m1') = '{}', 'mentor can erase');
select t_as(4);
insert into docs (org, path, data) values ('main','members/m9','{"full_name":"د","group_id":"f1","_pii":{"phone":"0999"}}');
select t_ok(murtaqa_private('main','members')->'members/m9'->>'phone' = '0999', 'club head adds a member with phone');
delete from docs where path = 'members/m9';
select t_as(1); update docs set data = data || '{"group_id":"f2"}' where path = 'members/m3';
select t_ok((select data->>'group_id' from docs where path = 'members/m3') = 'f2', 'owner moves a member');
select t_as(7); update docs set data = data || '{"meeting_day":"س"}' where path = 'groups/f1'; delete from docs where path = 'members/m1';
select t_ok(not exists (select 1 from docs where path = 'members/m1'), 'club followup still manages members');
-- الدوالّ القائمة: دعوة المقعد بالبريد
select t_as(1); select murtaqa_seat_invite('main', 's2', 'u3@x.org');
select t_as(3); select t_ok(murtaqa_start() is not null, 'start runs');
select t_ok(murtaqa_private('main','staff')->'staff/s2'->>'phone' = '0222', 'seat linked by email, phone kept');
select t_ok(murtaqa_private('main','access')->('access/' || auth.uid())->>'email' = 'u3@x.org', 'account email went to the private table');
reset role;
select t_ok(not exists (select 1 from docs where path like 'access/%' and data ?| array['email','_sys']), 'no email in access docs');
select t_ok(not exists (select 1 from docs_private v left join docs d using (org, path) where d.path is null), 'no orphans after deletes');
-- المزامنة من نسخة Claude: استبدال كامل
begin; select set_config('murtaqa.sync', 'on', true); update docs set data = data || '{"email":"z@x.org"}' where path = 'staff/s2'; commit;
select t_ok((select data from docs_private where path = 'staff/s2') = '{"email":"z@x.org"}', 'sync push replaces');
-- السرعة
insert into docs (path, data) select 'members/b' || i, jsonb_build_object('full_name', i, 'group_id', 'f1', 'phone', '05' || i) from generate_series(1, 5000) i;
do $$ declare t timestamptz := clock_timestamp(); n int; begin perform set_config('request.uid', '00000000-0000-0000-0000-000000000004', false);
  select count(*) into n from jsonb_object_keys(public.murtaqa_private('main', 'members')); raise notice 'speed: % rows in % ms', n, round(extract(epoch from clock_timestamp() - t) * 1000); end $$;
