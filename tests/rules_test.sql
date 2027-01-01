-- قواعد الكتابة وسجلّ الإدارة (بعد private_test.sql على القاعدة نفسها)
\set QUIET 1
\pset tuples_only on
reset role;
create or replace function t_no(q text, m text) returns void language plpgsql as $$ declare n int; begin
  begin execute q; get diagnostics n = row_count; exception when insufficient_privilege then raise notice 'ok %', m; return; end;
  if n = 0 then raise notice 'ok % (0 rows)', m; return; end if; raise exception 'FAIL allowed: %', m; end $$;
create or replace function t_yes(q text, m text) returns void language plpgsql as $$ declare n int; begin execute q; get diagnostics n = row_count; if n = 0 then raise exception 'FAIL 0 rows: %', m; end if; raise notice 'ok %', m; end $$;
grant execute on function t_no(text, text), t_yes(text, text) to authenticated;
delete from docs where path like 'members/b%';
insert into docs (path, data) values ('members/x1', '{"full_name":"أ","group_id":"f1"}'), ('members/x2', '{"full_name":"ب","group_id":"f2"}'),
 ('sessions/s1', '{"group_id":"f1","date":"2026-01-01"}'), ('sessions/s2', '{"group_id":"f2","date":"2026-01-01"}'),
 ('followups/w1', '{"member_id":"x1","content":"سرّ1"}'), ('followups/w2', '{"member_id":"x2","content":"سرّ2"}'),
 ('meetings/t1', '{"club_id":"n1","title":"اجتماع"}'), ('tasks/k2', '{"member_id":"x2","group_id":"f2","assignee_id":"00000000-0000-0000-0000-000000000002"}'),
 ('lessons/l2', '{"club_id":"n2","title":"لقاء","rows":{}}'), ('axes/a1', '{"name":"محور"}');
update docs set data = '{"role":"assistant","group_ids":["f1"]}' where path = 'access/00000000-0000-0000-0000-000000000003';
delete from docs_log;
set role authenticated;
select t_as(2);  -- مربّي ف1
select t_yes($q$ update docs set data = data || '{"notes":"ن"}' where path = 'sessions/s1' $q$, 'mentor: own session');
select t_yes($q$ insert into docs (org, path, data) values ('main','sessions/s1','{"group_id":"f1","date":"2026-01-02"}') on conflict (org, path) do update set data = excluded.data $q$, 'mentor: own session by upsert');
select t_no($q$ update docs set data = data || '{"notes":"ن"}' where path = 'sessions/s2' $q$, 'mentor: other session');
select t_no($q$ insert into docs (org, path, data) values ('main','sessions/s2','{"group_id":"f1"}') on conflict (org, path) do update set data = excluded.data $q$, 'mentor: other session by upsert, relabelled');
select t_no($q$ delete from docs where path = 'sessions/s2' $q$, 'mentor: delete other session');
select t_no($q$ update docs set data = '{"group_id":"f2"}' where path = 'sessions/s1' $q$, 'mentor: push a session to another group');
select t_yes($q$ update docs set data = data || '{"meeting_day":"الأربعاء","place":"م"}' where path = 'groups/f1' $q$, 'mentor: own meeting time');
select t_yes($q$ update docs set data = data || '{"ram":{"y":1448,"dates":["2027-02-12","2027-02-19"],"slot":"بعد التراويح"}}' where path = 'groups/f1' $q$, 'mentor: own Ramadan dates');
select t_no($q$ update docs set data = data || '{"ram":{"y":1448}}' where path = 'groups/f2' $q$, 'mentor: Ramadan dates of another group');
select t_yes($q$ insert into docs (org, path, data) values ('main','living/v1','{"group_id":"f1","date":"2027-02-12","kind":"في التراويح"}') $q$, 'mentor: living with own group');
select t_no($q$ insert into docs (org, path, data) values ('main','living/v2','{"group_id":"f2","date":"2027-02-12"}') $q$, 'mentor: living with another group');
select t_no($q$ insert into docs (org, path, data) values ('main','living/v3','{"date":"2027-02-12"}') $q$, 'mentor: living without a group');
select t_ok((select count(*) from docs where col = 'living') = 1, 'mentor reads own living');
select t_no($q$ update docs set data = data || '{"name":"اسم"}' where path = 'groups/f1' $q$, 'mentor: group name');
select t_no($q$ update docs set data = data || '{"meeting_day":"س"}' where path = 'groups/f2' $q$, 'mentor: other group');
select t_no($q$ insert into docs (org, path, data) values ('main','groups/f9','{"name":"ف","club_id":"n1"}') $q$, 'mentor: new group');
select t_yes($q$ update docs set data = data || '{"stage":"1"}' where path = 'members/x1' $q$, 'mentor: own member');
select t_no($q$ update docs set data = data || '{"stage":"1"}' where path = 'members/x2' $q$, 'mentor: other member');
select t_yes($q$ insert into docs (path, data) values ('members/mn1', '{"full_name":"ج","group_id":"f1"}') $q$, 'mentor: adds to his own group');
select t_no($q$ insert into docs (path, data) values ('members/mn2', '{"full_name":"ج","group_id":"f2"}') $q$, 'mentor: not to another group');
select t_no($q$ delete from docs where path = 'members/mn1' $q$, 'mentor: cannot delete a member');
select t_no($q$ insert into docs (org, path, data) values ('main','axes/a2','{"name":"م"}') $q$, 'mentor: axes');
select t_no($q$ insert into docs (org, path, data) values ('main','config/ward','{"items":[]}') $q$, 'mentor: config');
select t_no($q$ update docs set data = '{"name":"x"}' where path = 'clubs/n1' $q$, 'mentor: club');
select t_ok((select array_agg(path) from docs where col = 'followups') = array['followups/w1'], 'mentor reads own followups only');
select t_yes($q$ insert into docs (org, path, data) values ('main','followups/w3','{"member_id":"x1","content":"ج"}') on conflict (org, path) do update set data = excluded.data $q$, 'mentor: followup of own member');
select t_no($q$ insert into docs (org, path, data) values ('main','followups/w4','{"member_id":"x2","content":"ج"}') $q$, 'mentor: followup of other member');
select t_yes($q$ insert into docs (org, path, data) values ('main','followups/w5','{"member_id":"x2","content":"ج","task_id":"k2"}') on conflict (org, path) do update set data = excluded.data $q$, 'assignee closes a task outside his group');
select t_yes($q$ update docs set data = data || '{"status":"done"}' where path = 'tasks/k2' $q$, 'assignee updates his task');
select t_yes($q$ update docs set data = data || '{"rows":{"q":{"state":"حاضر"}}}' where path = 'lessons/l2' $q$, 'shared school lesson: attendance');
select t_no($q$ delete from docs where path = 'lessons/l2' $q$, 'other club lesson: no delete');
select t_no($q$ select 1 from docs_log $q$, 'log closed to direct reads');
select t_no($q$ select murtaqa_log('main') $q$, 'log: admin only');
select t_yes($q$ insert into docs (org, path, data) values ('main','skips/f1_2026-01-08','{"group_id":"f1","date":"2026-01-08","reason":"عطلة"}') $q$, 'mentor: own skipped session');
select t_no($q$ insert into docs (org, path, data) values ('main','skips/f2_2026-01-08','{"group_id":"f2","date":"2026-01-08","reason":"عطلة"}') $q$, 'mentor: skip in another group');
select t_no($q$ insert into docs (org, path, data) values ('main','skips/z_1','{"circle_id":"zz","date":"2026-01-08"}') $q$, 'mentor: skip of a circle not his');
select t_ok((select count(*) from docs where col = 'skips') = 1, 'mentor reads own skip');
select t_as(3);  -- مساعد ف1
select t_yes($q$ update docs set data = data || '{"notes":"م"}' where path = 'sessions/s1' $q$, 'assistant: session');
select t_no($q$ delete from docs where path = 'sessions/s1' $q$, 'assistant: no session delete');
select t_yes($q$ delete from docs where path = 'skips/f1_2026-01-08' $q$, 'assistant: undo a skip in his group');
select t_no($q$ update docs set data = data || '{"place":"م"}' where path = 'groups/f1' $q$, 'assistant: no group edit');
select t_no($q$ update docs set data = data || '{"stage":"م"}' where path = 'members/x1' $q$, 'assistant: no member edit');
select t_no($q$ insert into docs (path, data) values ('members/mn3', '{"full_name":"د","group_id":"f1"}') $q$, 'assistant: cannot add a member himself');
select t_yes($q$ insert into docs (path, data) values ('joins/j1', '{"full_name":"د","group_id":"f1","by_id":"00000000-0000-0000-0000-000000000003","_pii":{"guardian_phone":"0577"}}') $q$, 'assistant: proposes a member');
select t_no($q$ insert into docs (path, data) values ('joins/j2', '{"full_name":"د","group_id":"f2","by_id":"00000000-0000-0000-0000-000000000003"}') $q$, 'assistant: not in another group');
select t_no($q$ insert into docs (path, data) values ('joins/j3', '{"full_name":"د","group_id":"f1","by_id":"00000000-0000-0000-0000-000000000002"}') $q$, 'assistant: not in another name');
select t_ok((select not data ? 'guardian_phone' and not data ? '_pii' from docs where path = 'joins/j1'), 'proposal phone left docs');
select t_as(2);
select t_ok(murtaqa_private('main','joins')->'joins/j1'->>'guardian_phone' = '0577', 'mentor sees the proposal phone');
select t_yes($q$ insert into docs (path, data) values ('joins/j4', '{"full_name":"هـ","group_id":"f1","by_id":"00000000-0000-0000-0000-000000000002"}') $q$, 'mentor writes in his group');
select t_yes($q$ insert into docs (path, data) values ('staff/h1', '{"name":"م","role":"مساعد المربّي","group_id":"f1","_pii":{"email":"h@x.org"}}') $q$, 'mentor: adds his assistant');
select t_ok((select not data ? 'email' from docs where path = 'staff/h1') and murtaqa_private('main','staff')->'staff/h1'->>'email' = 'h@x.org', 'mentor sees his assistant email, kept private');
select t_no($q$ insert into docs (path, data) values ('staff/h2', '{"name":"م","role":"مساعد المربّي","group_id":"f2"}') $q$, 'mentor: no assistant in another group');
select t_no($q$ insert into docs (path, data) values ('staff/h3', '{"name":"م","role":"مربٍّ","group_id":"f1"}') $q$, 'mentor: cannot add a mentor');
select t_no($q$ update docs set data = data || '{"role":"مربٍّ"}' where path = 'staff/h1' $q$, 'mentor: cannot turn an assistant into a mentor');
select t_no($q$ update docs set data = data || '{"account_id":"00000000-0000-0000-0000-000000000009"}' where path = 'staff/h1' $q$, 'mentor: cannot link an account');
select t_no($q$ select murtaqa_seat_invite('main', 'h1', 'h@x.org') $q$, 'mentor: cannot open the login');
select t_as(3);
select t_no($q$ insert into docs (path, data) values ('staff/h4', '{"name":"م","role":"مساعد المربّي","group_id":"f1"}') $q$, 'assistant: cannot add an assistant');
select t_no($q$ delete from docs where path = 'staff/h1' $q$, 'assistant: cannot remove one');
select t_as(2); select t_yes($q$ delete from docs where path = 'staff/h1' $q$, 'mentor: removes his unlinked assistant');
select t_as(3);
select t_no($q$ delete from docs where path = 'joins/j4' $q$, 'assistant: cannot remove what is not his');
select t_as(9);
select t_ok(not exists (select 1 from docs where col = 'joins'), 'other head: sees no proposals');
select t_ok(murtaqa_private('main','joins') = '{}'::jsonb, 'other head: nor their phones');
select t_as(6);
select t_ok(not exists (select 1 from docs where col = 'joins'), 'activities officer: sees no proposals');
select t_as(4);
select t_ok(murtaqa_private('main','joins')->'joins/j1'->>'guardian_phone' = '0577', 'head sees the proposal phone');
select t_yes($q$ delete from docs where path = 'joins/j1' $q$, 'head settles a proposal');
select t_as(4);  -- رئيس ن1
select t_yes($q$ insert into docs (org, path, data) values ('main','groups/f8','{"name":"ف","club_id":"n1"}') $q$, 'head: new group in his club');
select t_no($q$ insert into docs (org, path, data) values ('main','groups/f7','{"name":"ف","club_id":"n2"}') $q$, 'head: not in another club');
select t_yes($q$ update docs set data = data || '{"notes":"ر"}' where path = 'sessions/s1' $q$, 'head: club session');
select t_yes($q$ update docs set data = data || '{"title":"ر"}' where path = 'meetings/t1' $q$, 'head: his meeting');
select t_no($q$ insert into docs (org, path, data) values ('main','cell_reports/r','{"club_id":"n2"}') $q$, 'head: other club report');
select t_as(9);  -- رئيس ن2
select t_no($q$ update docs set data = data || '{"title":"ر"}' where path = 'meetings/t1' $q$, 'other head: meeting');
select t_no($q$ insert into docs (org, path, data) values ('main','office_cfg/n1','{"tg":"x"}') $q$, 'other head: office config');
select t_as(6);  -- أنشطة ن1
select t_yes($q$ insert into docs (org, path, data) values ('main','activities/v1','{"club_id":"n1","title":"ن"}') $q$, 'activities: his club');
select t_no($q$ update docs set data = data || '{"notes":"ر"}' where path = 'sessions/s1' $q$, 'activities: no sessions');
select t_ok(not exists (select 1 from docs where col = 'followups'), 'activities: no followups');
select t_as(5);  -- متابع مركزي
select t_yes($q$ update docs set data = data || '{"notes":"ر"}' where path = 'sessions/s2' $q$, 'central: any session');
select t_yes($q$ update docs set data = data || '{"commune":"ب"}' where path = 'clubs/n1' $q$, 'central: clubs');
select t_ok((select count(*) from docs where col = 'followups') = 4, 'central reads all followups');
select t_as(8);  -- موقوف
select t_no($q$ update docs set data = data || '{"notes":"ر"}' where path = 'sessions/s1' $q$, 'suspended');
select t_as(1);
select t_yes($q$ insert into docs (org, path, data) values ('main','config/ward','{"items":[]}') $q$, 'owner: config');
select t_yes($q$ delete from docs where path = 'members/x2' $q$, 'owner: delete a member');
select t_ok((select murtaqa_log('main')->0->>'op' = 'delete' and murtaqa_log('main')->0->>'label' = 'ب' and murtaqa_log('main')->0->>'who' is not null), 'log: last deletion with its author');
select t_ok((select count(*) from jsonb_array_elements(murtaqa_log('main')) x where x->>'col' = 'groups' and x->'fields' ? 'meeting_day') = 1, 'log: changed fields');
reset role;
select t_ok(not exists (select 1 from docs_log where col in ('followups', 'sessions') and op <> 'delete'), 'log: daily work not logged');
insert into docs (path, data) select 'followups/z' || i, '{"member_id":"x1","content":"س"}' from generate_series(1, 2000) i;
set role authenticated; select t_as(2);
do $$ declare t timestamptz := clock_timestamp(); n int; begin select count(*) into n from docs where col = 'followups'; raise notice 'speed: % notes in % ms', n, round(extract(epoch from clock_timestamp() - t) * 1000); end $$;
-- الحلقات القرآنيّة: معلّم حلقة لا يتجاوز حلقته، وهاتف الوليّ معزول
reset role;
insert into docs (path, data) values ('circles/q1', '{"name":"ح1","club_id":"n1"}'), ('circles/q2', '{"name":"ح2","club_id":"n2"}'), ('circles/q3', '{"name":"ح3"}'),
 ('circle_sessions/z2', '{"circle_id":"q2","date":"2026-01-01","rows":{}}');
insert into docs (path, data) values ('students/u1', '{"full_name":"أ","circle_id":"q1","guardian_phone":"0551","birth_date":"2015-01-01"}'), ('students/u2', '{"full_name":"ب","circle_id":"q2","guardian_phone":"0552"}');
update docs set data = '{"role":"circle_teacher","roles":["circle_teacher"],"circle_ids":["q1"]}' where path = 'access/00000000-0000-0000-0000-000000000003';
select t_ok(not exists (select 1 from docs where col = 'students' and data ?| array['guardian_phone','birth_date']), 'student phone left docs');
set role authenticated;
select t_as(3);  -- معلّم ح1
select t_yes($q$ insert into docs (org, path, data) values ('main','circle_sessions/z1','{"circle_id":"q1","date":"2026-01-01","rows":{}}') $q$, 'teacher: own circle session');
select t_no($q$ update docs set data = data || '{"notes":"ن"}' where path = 'circle_sessions/z2' $q$, 'teacher: other circle session');
select t_no($q$ update docs set data = data || '{"circle_id":"q2"}' where path = 'circle_sessions/z1' $q$, 'teacher: push a session to another circle');
select t_yes($q$ insert into docs (org, path, data) values ('main','students/u3','{"full_name":"ج","circle_id":"q1","_pii":{"guardian_phone":"0553"}}') $q$, 'teacher: new student');
select t_no($q$ insert into docs (org, path, data) values ('main','students/u4','{"full_name":"د","circle_id":"q2"}') $q$, 'teacher: no student in another circle');
select t_no($q$ update docs set data = data || '{"circle_id":"q1"}' where path = 'students/u2' $q$, 'teacher: cannot pull a student (and his phone)');
select t_no($q$ update docs set data = data || '{"name":"x"}' where path = 'circles/q1' $q$, 'teacher: circle itself');
select t_no($q$ update docs set data = data || '{"notes":"ن"}' where path = 'sessions/s1' $q$, 'teacher: no group sessions');
select t_no($q$ update docs set data = data || '{"circle_ids":["q1","q2"]}' where path = 'access/00000000-0000-0000-0000-000000000003' $q$, 'teacher: cannot widen himself');
select t_ok(murtaqa_private('main','students') = '{"students/u1":{"birth_date":"2015-01-01","guardian_phone":"0551"},"students/u3":{"guardian_phone":"0553"}}'::jsonb, 'teacher sees phones of his circle only');
select t_as(2);  -- مربّي ف1 في ن1: ليس معلّم حلقة
select t_no($q$ update docs set data = data || '{"notes":"ن"}' where path = 'circle_sessions/z1' $q$, 'mentor: no circle session');
select t_ok(murtaqa_private('main','students') = '{}'::jsonb, 'mentor sees no student phone');
select t_as(4);  -- رئيس ن1
select t_yes($q$ update docs set data = data || '{"place":"م"}' where path = 'circles/q1' $q$, 'head: circle of his club');
select t_yes($q$ update docs set data = data || '{"_pii":{"email":"t@x.org"}}' where path = 'circles/q1' $q$, 'head: teacher email');
select t_ok((select not data ? 'email' from docs where path = 'circles/q1') and murtaqa_private('main','circles')->'circles/q1'->>'email' = 't@x.org', 'teacher email is private');
select t_as(2); select t_ok(murtaqa_private('main','circles') = '{}'::jsonb, 'mentor sees no teacher email'); select t_as(4);
select t_no($q$ update docs set data = data || '{"place":"م"}' where path = 'circles/q3' $q$, 'head: circle without a club');
select t_no($q$ update docs set data = data || '{"club_id":"n2"}' where path = 'circles/q1' $q$, 'head: no handing over to another club');
select t_ok((select count(*) from jsonb_object_keys(murtaqa_private('main','students'))) = 2, 'head sees phones of his club circles');
-- الضمّ من الحلقة إلى الفوج: بطاقة المتربّي وربط الطالب في طلب واحد، يُحفظان معًا أو لا يُحفظ شيء
select t_yes($q$ insert into docs (org, path, data) values ('main','members/zu1','{"full_name":"أ","group_id":"f1","_pii":{"guardian_phone":"0551"}}'), ('main','students/u1','{"full_name":"أ","circle_id":"q1","member_id":"zu1","_pii":{"guardian_phone":"0551"}}')
  on conflict (org, path) do update set data = excluded.data $q$, 'head: joins a student in one save');
select t_ok((select data->>'member_id' from docs where path = 'students/u1') = 'zu1' and (select data->>'group_id' from docs where path = 'members/zu1') = 'f1', 'joined: card and link together');
select t_no($q$ insert into docs (org, path, data) values ('main','members/zu9','{"full_name":"ب","group_id":"f1"}'), ('main','students/u2','{"full_name":"ب","circle_id":"q2","member_id":"zu9"}')
  on conflict (org, path) do update set data = excluded.data $q$, 'head: a student of another club');
select t_ok(not exists (select 1 from docs where path = 'members/zu9'), 'refused link leaves no stray card');
-- مدير المدرسة القرآنيّة في ن1: الحلقات كرئيس النادي، ولا شيء من الأفواج والحسابات
reset role;
update docs set data = '{"role":"quran_head","roles":["quran_head"],"club_id":"n1","modules":["zad"]}' where path = 'access/00000000-0000-0000-0000-000000000003';
set role authenticated; select t_as(3);
select t_yes($q$ insert into docs (org, path, data) values ('main','circles/q5','{"name":"ح5","club_id":"n1"}') $q$, 'quran head: new circle in his club');
select t_yes($q$ update docs set data = data || '{"place":"م٢"}' where path = 'circles/q1' $q$, 'quran head: edits a circle');
select t_no($q$ insert into docs (org, path, data) values ('main','circles/q6','{"name":"ح6","club_id":"n2"}') $q$, 'quran head: no circle in another club');
select t_no($q$ update docs set data = data || '{"club_id":"n2"}' where path = 'circles/q1' $q$, 'quran head: no handing over');
select t_no($q$ update docs set data = data || '{"place":"م"}' where path = 'circles/q2' $q$, 'quran head: other club circle');
select t_yes($q$ insert into docs (org, path, data) values ('main','students/u5','{"full_name":"هـ","circle_id":"q5","_pii":{"guardian_phone":"0555"}}') $q$, 'quran head: new student');
select t_yes($q$ update docs set data = data || '{"circle_id":"q5"}' where path = 'students/u3' $q$, 'quran head: moves a student between his circles');
select t_no($q$ update docs set data = data || '{"circle_id":"q2"}' where path = 'students/u5' $q$, 'quran head: not to another club');
select t_no($q$ update docs set data = data || '{"circle_id":"q1"}' where path = 'students/u2' $q$, 'quran head: cannot pull a student');
select t_yes($q$ update docs set data = data || '{"notes":"ن"}' where path = 'circle_sessions/z1' $q$, 'quran head: session of his club');
select t_no($q$ update docs set data = data || '{"notes":"ن"}' where path = 'circle_sessions/z2' $q$, 'quran head: session of another club');
select t_ok((select count(*) from jsonb_object_keys(murtaqa_private('main','students'))) = 3 and not murtaqa_private('main','students') ? 'students/u2', 'quran head sees phones of his circles only');
select t_ok(murtaqa_private('main','members') = '{}'::jsonb and not murtaqa_private('main','staff') ? 'staff/s1', 'quran head sees no phone of a group');
select t_ok((select count(*) from docs where col = 'circle_sessions') = 1 and not exists (select 1 from docs where col = 'students' and data->>'circle_id' = 'q2'), 'quran head reads his circles only');
select t_ok(not exists (select 1 from docs where col = 'sessions'), 'quran head reads no group session');
select t_no($q$ insert into docs (org, path, data) values ('main','members/qh1','{"full_name":"أ","group_id":"f1"}') $q$, 'quran head: no members');
select t_no($q$ update docs set data = data || '{"place":"م"}' where path = 'groups/f1' $q$, 'quran head: no groups');
select t_no($q$ update docs set data = data || '{"club_id":"n2"}' where path = 'access/00000000-0000-0000-0000-000000000003' $q$, 'quran head: cannot widen himself');
select t_as(6);  -- أنشطة ن1
select t_no($q$ delete from docs where path = 'students/u1' $q$, 'activities: no students');
select t_as(1);
select t_yes($q$ select 1 from murtaqa_invite('main','t@x.org','["circle_teacher"]',null,'["zad"]','q2') $q$, 'owner invites a teacher to his circle');
reset role;
set role authenticated; select t_as(1);
do $$ begin perform murtaqa_invite('main','h@x.org','["quran_head"]',null,'["zad"]'); raise exception 'FAIL quran head without a club'; exception when check_violation then null; end $$;
select t_yes($q$ select 1 from murtaqa_invite('main','h@x.org','["quran_head"]','n1','["zad"]') $q$, 'owner invites a quran head');
reset role;
select t_ok((select data->'roles' from org_invites where email = 'h@x.org') = '["quran_head"]'::jsonb, 'invite carries the quran head');
select t_ok((select data from org_invites where email = 't@x.org') = '{"role":"circle_teacher","roles":["circle_teacher"],"modules":["zad"],"circle_ids":["q2"]}'::jsonb, 'invite carries the circle');

-- ---------- هواتف المدرسة والمراكز والأنشطة ----------
insert into auth.users (id, email, email_confirmed_at) select ('00000000-0000-0000-0000-0000000000' || i)::uuid, 'u' || i || '@x.org', now() from generate_series(10, 13) i;
create or replace function t_as2(n int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-0000000000' || n, false) $$;
insert into public.docs (path, data) select 'access/00000000-0000-0000-0000-0000000000' || x.i, x.d::jsonb from (values
 (10, '{"roles":["training"],"club_id":"n1"}'), (11, '{"roles":["module_lead"],"modules":["rawahil","nour"]}'), (12, '{"roles":["awtad_lead"],"modules":["awtad"]}'), (13, '{"roles":["media"],"club_id":"n1"}')) x(i, d);
insert into public.docs (path, data) values ('trainees/r1', '{"full_name":"ر","club_id":"n1","phone":"0501"}'), ('trainees/r2', '{"full_name":"ز","club_id":"n2","phone":"0502"}'),
 ('centers/k1', '{"season":"ص","club_id":"n1"}'), ('centers/k0', '{"season":"ع"}'), ('campers/w1', '{"full_name":"و","center_id":"k1","phone":"0503"}'), ('campers/w0', '{"full_name":"ي","center_id":"k0","phone":"0504"}'),
 ('center_staff/v1', '{"name":"ط","center_id":"k1","phone":"0505"}'),
 ('activities/aw1', '{"title":"رحلة","club_id":"n1","project":"awtad","by_id":"00000000-0000-0000-0000-000000000002","participants":[{"k":"m1","pid":"m1","name":"أ"},{"k":"x1","name":"ضيف","gphone":"0601"}],"staff":[{"name":"س","phone":"0602"},{"name":"ع"}]}');
select t_ok(not exists (select 1 from docs where col in ('trainees','campers','center_staff') and data ? 'phone') and not exists (select 1 from docs where path = 'activities/aw1' and (data::text like '%0601%' or data::text like '%0602%')), 'contacts: nothing left in docs');
select t_ok((select data->'participants' from docs where path = 'activities/aw1') = '[{"k":"m1","pid":"m1","name":"أ"},{"k":"x1","name":"ضيف"}]' and (select data->'staff' from docs where path = 'activities/aw1') = '[{"name":"س"},{"name":"ع"}]', 'contacts: lists keep their order and the rest');
select t_ok((select (data->>'contacts')::jsonb from docs_private where path = 'activities/aw1') = '{"p":{"x1":"0601"},"s":{"س":"0602"}}', 'contacts: gathered in one key');
set role authenticated;
select t_as(4); select t_ok(murtaqa_private('main','trainees') = '{"trainees/r1":{"phone":"0501"}}' and murtaqa_private('main','campers') = '{"campers/w1":{"phone":"0503"}}' and murtaqa_private('main','center_staff') ? 'center_staff/v1' and murtaqa_private('main','activities') ? 'activities/aw1', 'head: contacts of his club only');
select t_as(9); select t_ok(murtaqa_private('main','trainees') = '{"trainees/r2":{"phone":"0502"}}' and murtaqa_private('main','campers') = '{}' and murtaqa_private('main','activities') = '{}', 'other head: his own only');
select t_as2(10); select t_ok(murtaqa_private('main','trainees') = '{"trainees/r1":{"phone":"0501"}}' and murtaqa_private('main','campers') = '{}', 'training officer: trainees of his club');
select t_as2(11); select t_ok((select count(*) from jsonb_object_keys(murtaqa_private('main','trainees'))) = 2 and (select count(*) from jsonb_object_keys(murtaqa_private('main','campers'))) = 2 and murtaqa_private('main','activities') = '{}', 'project lead: his projects');
select t_as2(12); select t_ok(murtaqa_private('main','activities') ? 'activities/aw1' and murtaqa_private('main','trainees') = '{}', 'awtad lead: field activities');
select t_as(6); select t_ok(murtaqa_private('main','activities') ? 'activities/aw1' and murtaqa_private('main','trainees') = '{}', 'activities officer: cards of his club');
select t_as(2); select t_ok(murtaqa_private('main','activities') ? 'activities/aw1', 'who made the card sees its contacts');
select t_as2(13); select t_ok(murtaqa_private('main','activities') = '{}' and murtaqa_private('main','trainees') = '{}' and murtaqa_private('main','campers') = '{}', 'media officer: no contacts');
select t_no($q$ update docs set data = data || '{"by_id":"00000000-0000-0000-0000-000000000013"}' where path = 'activities/aw1' $q$, 'cannot sign a card to see its contacts');
select t_no($q$ update docs set data = data || '{"club_id":"n1"}' where path = 'centers/k0' $q$, 'cannot claim a center to see its contacts');
select t_yes($q$ update docs set data = data || '{"notes":"ن","_pii":{}}' where path = 'activities/aw1' $q$, 'media officer edits the card');
select t_as(4); select t_ok(murtaqa_private('main','activities')->'activities/aw1' ? 'contacts', '... and the contacts stay');
select t_yes($q$ update docs set data = data || '{"_pii":{"contacts":"{\"p\":{},\"s\":{}}"}}' where path = 'activities/aw1' $q$, 'head rewrites contacts');
-- ---------- القراءة: كلٌّ في نطاقه ----------
reset role;
insert into public.docs (path, data) values ('sessions/y1', '{"group_id":"f1","date":"2026-12-01"}'), ('sessions/y2', '{"group_id":"f2","date":"2026-12-01"}'), ('tasks/y1', '{"group_id":"f2","assignee_id":"00000000-0000-0000-0000-000000000003"}'), ('tasks/y2', '{"kind":"office","club_id":"n2"}'),
 ('visits/y1', '{"group_id":"f2","club_id":"n2","by_id":"00000000-0000-0000-0000-000000000006"}'), ('cell_reports/y1', '{"club_id":"n2"}'), ('meetings/y1', '{"club_id":"n2","invitees":[{"key":"00000000-0000-0000-0000-000000000002"}]}'), ('meetings/y2', '{"club_id":"n2"}'), ('monthly_notes/y1', '{"group_id":"f2"}');
create or replace function t_sees(p text) returns boolean language sql as $$ select exists (select 1 from public.docs where org = 'main' and path = p) $$;
grant execute on function t_sees(text), t_as2(int) to authenticated;
set role authenticated;
select t_as(2); select t_ok(t_sees('sessions/y1') and not t_sees('sessions/y2') and t_sees('members/zu1') and not t_sees('members/m2') and t_sees('meetings/y1') and not t_sees('meetings/y2') and not t_sees('monthly_notes/y1') and not t_sees('cell_reports/y1'), 'read: mentor within his scope, and the meeting he is invited to');
select t_as(3); select t_ok(t_sees('tasks/y1') and not t_sees('tasks/y2') and not t_sees('sessions/y2'), 'read: a task given to me, though out of my group');
select t_as(6); select t_ok(t_sees('visits/y1') and not t_sees('sessions/y1') and t_sees('members/zu1') and not t_sees('members/m2'), 'read: office member: names of his club, no sessions');
select t_as2(13); select t_ok(not t_sees('members/zu1') and not t_sees('sessions/y1') and t_sees('trainees/r2') and t_sees('activities/aw1'), 'read: media officer: shared work only');
select t_as(9); select t_ok(t_sees('sessions/y2') and not t_sees('sessions/y1') and t_sees('visits/y1') and t_sees('tasks/y2'), 'read: head of the other club');
-- زيارة الحلقة: لمعلّمها ورئيس ناديها، لا لمن سواهما
reset role; insert into public.docs (path, data) values ('visits/cq1', '{"circle_id":"q1","club_id":"n1","by_id":"00000000-0000-0000-0000-000000000001"}'), ('visits/cq2', '{"circle_id":"q2","club_id":"n2","by_id":"00000000-0000-0000-0000-000000000001"}'); set role authenticated;
select t_as(3); select t_ok(t_sees('visits/cq1') and not t_sees('visits/cq2'), 'read: teacher sees the visit to his circle only');
select t_as(4); select t_ok(t_sees('visits/cq1') and not t_sees('visits/cq2'), 'read: head sees circle visits of his club');
select t_as(2); select t_ok(not t_sees('visits/cq1'), 'read: a mentor does not');
select t_as(8); select t_ok(not t_sees('sessions/y1') and not t_sees('members/zu1') and not t_sees('tasks/y1'), 'read: suspended sees nothing');
select t_as(5); select t_ok(t_sees('sessions/y1') and t_sees('sessions/y2') and t_sees('members/m2') and t_sees('meetings/y2'), 'read: central followup sees all');
select t_as(1); select t_ok(t_sees('sessions/y1') and t_sees('sessions/y2') and t_sees('cell_reports/y1'), 'read: owner sees all');
reset role;
insert into public.docs (path, data) values ('nour_meets/q2', '{"club_id":"n2","date":"2026-12-01"}'), ('nour_marks/q2', '{"club_id":"n2"}');
set role authenticated;
select t_as(9); select t_ok(t_sees('nour_meets/q2') and t_sees('nour_marks/q2'), 'read: head sees the center records of his club');
select t_as(6); select t_ok(not t_sees('nour_meets/q2') and not t_sees('nour_marks/q2'), 'read: another club does not');
select t_no($q$ update docs set data = data || '{"note":"x"}' where path = 'nour_marks/q2' $q$, 'nor writes them');
reset role;
insert into public.docs (path, data) values ('sab_places/q2', '{"club_id":"n2","name":"مدرسة","phone":"021000000"}'), ('sab_visits/q2', '{"club_id":"n2","date":"2026-12-01"}'), ('sab_weeks/2026-12-26', '{"topic":"f1"}');
set role authenticated;
select t_as(9); select t_ok(t_sees('sab_places/q2') and t_sees('sab_visits/q2') and t_sees('sab_weeks/2026-12-26'), 'read: head sees the visits of his club and the weekly topic');
select t_no($q$ insert into docs (path, data) values ('sab_weeks/2027-01-02', '{"topic":"f2"}') $q$, 'a club head does not choose the weekly topic');
select t_no($q$ insert into docs (path, data) values ('sab_visits/nc', '{"date":"2026-12-01"}') $q$, 'nor writes a visit without a club');
insert into docs (path, data) values ('sab_visits/w2', '{"club_id":"n2","date":"2026-12-02"}'), ('sab_team/n2', '{"club_id":"n2","speak":"س"}');
select t_ok(t_sees('sab_visits/w2') and t_sees('sab_team/n2'), 'but he writes those of his club');
select t_as(6); select t_ok(not t_sees('sab_places/q2') and not t_sees('sab_visits/q2') and not t_sees('sab_team/n2') and t_sees('sab_weeks/2026-12-26'), 'read: another club sees the weekly topic only');
select t_no($q$ insert into docs (path, data) values ('sab_visits/x2', '{"club_id":"n2","date":"2026-12-01"}') $q$, 'nor writes visits there');
select t_as(5); insert into docs (path, data) values ('sab_weeks/2027-01-02', '{"topic":"f2"}'); select t_ok(t_sees('sab_weeks/2027-01-02') and t_sees('sab_visits/q2'), 'central followup chooses the topic and sees all');
select set_config('request.uid', '', false) \gset x_
select t_ok((select count(*) from docs) = 0, 'read: signed out sees nothing');
reset role;
