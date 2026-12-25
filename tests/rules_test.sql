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
select t_no($q$ update docs set data = data || '{"name":"اسم"}' where path = 'groups/f1' $q$, 'mentor: group name');
select t_no($q$ update docs set data = data || '{"meeting_day":"س"}' where path = 'groups/f2' $q$, 'mentor: other group');
select t_no($q$ insert into docs (org, path, data) values ('main','groups/f9','{"name":"ف","club_id":"n1"}') $q$, 'mentor: new group');
select t_yes($q$ update docs set data = data || '{"stage":"1"}' where path = 'members/x1' $q$, 'mentor: own member');
select t_no($q$ update docs set data = data || '{"stage":"1"}' where path = 'members/x2' $q$, 'mentor: other member');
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
select t_as(3);  -- مساعد ف1
select t_yes($q$ update docs set data = data || '{"notes":"م"}' where path = 'sessions/s1' $q$, 'assistant: session');
select t_no($q$ delete from docs where path = 'sessions/s1' $q$, 'assistant: no session delete');
select t_no($q$ update docs set data = data || '{"place":"م"}' where path = 'groups/f1' $q$, 'assistant: no group edit');
select t_no($q$ update docs set data = data || '{"stage":"م"}' where path = 'members/x1' $q$, 'assistant: no member edit');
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
