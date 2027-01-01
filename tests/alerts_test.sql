-- «نبّه» ورقم الاتّصال: من ينبّه من، ومن يقرأ، ومن يرى الرقم
\set QUIET 1
\pset tuples_only on
reset role;
delete from docs where col in ('access', 'alerts', 'contacts', 'circles');
insert into docs (org, path, data) values ('main','circles/z1','{"club_id":"n1","name":"ح"}'), ('main','groups/f1','{"club_id":"n1"}'), ('main','groups/f2','{"club_id":"n2"}'), ('main','groups/f3','{"club_id":"n3"}')
  on conflict (org, path) do update set data = excluded.data;
insert into docs (path, data) select 'access/00000000-0000-0000-0000-00000000000' || k, d::jsonb from (values
 ('2','{"name":"مربّي ف1","role":"mentor","group_ids":["f1"]}'), ('3','{"role":"assistant","group_ids":["f1"]}'), ('4','{"roles":["club_manager"],"club_id":"n1"}'),
 ('5','{"role":"followup"}'), ('6','{"role":"activities","club_id":"n1"}'), ('7','{"role":"circle_teacher","circle_ids":["z1"]}'), ('8','{"role":"mentor","group_ids":["f3"]}'), ('9','{"role":"club_manager","club_id":"n2"}')) x(k, d);
create or replace function u(n int) returns text language sql immutable as $$ select '00000000-0000-0000-0000-00000000000' || n $$;
grant execute on function u(int) to authenticated;
create or replace function al(id text, b int, t int) returns text language sql as $$ select format('insert into docs (org, path, data) values (''main'',''alerts/%s'',''{"by_id":"%s","to_id":"%s","by_name":"منتحل","text":"ن"}'')', id, u(b), u(t)) $$;
grant execute on function al(text, int, int) to authenticated;
set role authenticated;
select t_as(4);
select t_yes(al('a1', 4, 2), 'head alerts a mentor of his club'); select t_yes(al('a2', 4, 7), 'head alerts his circle teacher'); select t_yes(al('a3', 4, 6), 'head alerts an office member');
select t_no(al('x1', 4, 8), 'head: not in another club'); select t_no(al('x2', 4, 5), 'head: not upwards'); select t_no(al('x3', 5, 2), 'no forged sender'); select t_no(al('x4', 4, 9), 'head: not a peer');
select t_no($q$ update docs set data = data || '{"seen":"2026-01-01"}' where path = 'alerts/a1' $q$, 'sender does not answer for him');
select t_as(5);
select t_yes(al('b1', 5, 4), 'central alerts a head'); select t_no(al('x5', 5, 2), 'central: mentor goes through the head'); select t_yes(al('b2', 5, 8), 'central: direct where the club has no head');
select t_ok((select array_agg(path order by path) from docs where col = 'alerts') = array['alerts/b1','alerts/b2'], 'central reads his own alerts only');
select t_as(1);
select t_ok(not exists (select 1 from docs where col = 'alerts'), 'owner does not read others alerts'); select t_no($q$ delete from docs where path = 'alerts/a1' $q$, 'owner does not delete them');
select t_as(6);
select t_ok((select count(*) from docs where col = 'alerts') = 1, 'a colleague sees nothing of the rest'); select t_no(al('x6', 6, 2), 'office member: no alerts');
select t_as(2);
select t_ok((select data->>'text' = 'ن' from docs where path = 'alerts/a1'), 'mentor reads it');
select t_yes($q$ insert into docs (org, path, data) select org, path, data || '{"seen":"2026-01-01","reply":"تمّ"}' from docs where path = 'alerts/a1' on conflict (org, path) do update set data = excluded.data $q$, 'mentor answers (upsert)');
select t_no($q$ update docs set data = data || '{"text":"غيره"}' where path = 'alerts/a1' $q$, 'mentor does not rewrite it'); select t_no($q$ delete from docs where path = 'alerts/a1' $q$, 'mentor does not delete it');
select t_yes(al('c1', 2, 3), 'mentor alerts his assistant'); select t_no(al('x7', 2, 7), 'mentor: no teacher');
select t_yes(format($q$ insert into docs (org, path, data) values ('main','contacts/%s','{"phone":"0550000000"}') $q$, u(2)), 'own number');
select t_no(format($q$ insert into docs (org, path, data) values ('main','contacts/%s','{"phone":"0550000000"}') $q$, u(4)), 'not another number');
select t_no(format($q$ update docs set data = '{"phone":"javascript:x"}' where path = 'contacts/%s' $q$, u(2)), 'digits only');
select t_as(4); select t_ok((select count(*) from docs where col = 'contacts') = 1, 'head sees the number'); select t_yes($q$ delete from docs where path = 'alerts/a3' $q$, 'sender withdraws');
select t_as(3); select t_ok(not exists (select 1 from docs where col = 'contacts'), 'assistant does not'); select t_as(6); select t_ok(not exists (select 1 from docs where col = 'contacts'), 'colleague does not');
select t_as(9); select t_ok(not exists (select 1 from docs where col = 'contacts'), 'other head does not'); select t_as(5); select t_ok(not exists (select 1 from docs where col = 'contacts'), 'central: through the head');
select t_ok(exists (select 1 from docs where col = 'groups'), 'other documents as before');
reset role; update docs set data = '{"role":"quran_head","roles":["quran_head"],"club_id":"n1"}' where path = 'access/' || u(6); set role authenticated; select t_as(6);
select t_yes(al('q1', 6, 7), 'quran head alerts the teacher of his club'); select t_no(al('x8', 6, 2), 'quran head: no mentor'); select t_no(al('x9', 6, 4), 'quran head: not upwards');
select t_as(4); select t_yes(al('q2', 4, 6), 'head alerts the quran head');
reset role;
select t_ok((select data->>'by_name' from docs where path = 'alerts/c1') = 'مربّي ف1', 'name comes from the account');
delete from auth.users where id = u(2)::uuid;
select t_ok(not exists (select 1 from docs where col = 'contacts') and not exists (select 1 from docs where path in ('alerts/a1','alerts/c1')), 'account deletion clears number and alerts');
