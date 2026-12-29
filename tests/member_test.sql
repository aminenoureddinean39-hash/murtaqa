-- حساب المتربّي (بعد rules_test.sql على القاعدة نفسها)
\set QUIET 1
\pset tuples_only on
reset role;
create or replace function t_as2(n int) returns void language sql as $$ select set_config('request.uid', '00000000-0000-0000-0000-0000000001' || lpad(n::text, 2, '0'), false) $$;
insert into auth.users (id, email, email_confirmed_at, raw_user_meta_data) select ('00000000-0000-0000-0000-0000000001' || lpad(i::text, 2, '0'))::uuid, 'y' || i || '@x.org', now(), '{"name":"ي"}' from generate_series(1, 4) i;
insert into docs (path, data) values ('groups/g1', '{"name":"السنابل","club_id":"n1","level":"رواسي","meeting_day":"الاربعاء","meeting_time":"بعد المغرب"}'), ('groups/g2', '{"name":"البراعم","club_id":"n1","level":"بنيان"}'), ('groups/g3', '{"name":"آخر","club_id":"n2","level":"رسوخ"}'),
 ('members/y1', '{"full_name":"سعد","group_id":"g1","status":"نشط","phone":"0555","notes":"سرّ المربّي"}'), ('members/y2', '{"full_name":"زيد","group_id":"g1"}'), ('members/y3', '{"full_name":"طفل","group_id":"g2"}'), ('members/y4', '{"full_name":"بعيد","group_id":"g3"}'), ('members/y5', '{"full_name":"غائب","group_id":"g1","status":"منقطع"}'),
 ('sessions/ys', '{"group_id":"g1","date":"2026-12-02","notes":"سرّ الحصّة","rows":{"y1":{"state":"حاضر","note":"ملاحظة خاصّة"},"y2":{"state":"غائب"}}}'),
 ('staff/ys1', '{"name":"المربّي فلان","group_id":"g1","role":"مربٍّ","phone":"0999"}'), ('followups/yw', '{"member_id":"y1","content":"سرّ"}');
update docs set data = '{"roles":["mentor"],"group_ids":["f1","g1","g2"],"club_id":"n1"}' where path = 'access/00000000-0000-0000-0000-000000000002';
update docs set data = '{"roles":["assistant"],"group_ids":["g1"]}' where path = 'access/00000000-0000-0000-0000-000000000003';
create temp table k (n text primary key, v text); grant all on k to authenticated;
select t_ok(murtaqa_week_end('الأربعاء', '2026-12-28') = '2026-12-30' and murtaqa_week_end('الاربعاء', '2026-12-30') = '2026-12-30' and murtaqa_week_end('الأحد', '2026-12-28') = '2027-01-03'
  and murtaqa_week_end('الجمعة', '2026-12-28') = '2027-01-01' and murtaqa_week_end('السبت', '2026-12-28') = '2027-01-02' and murtaqa_week_end('الاثنين', '2026-12-28') = '2026-12-28'
  and murtaqa_week_end('الثلاثاء', '2026-12-28') = '2026-12-29' and murtaqa_week_end('الخميس', '2026-12-28') = '2026-12-31' and murtaqa_week_end(null, '2026-12-28') = '2027-01-01', 'week end by meeting day, any spelling, Friday when unset');
select t_ok(murtaqa_ward_pct('{"a":[true,true,true,true,true,true,true],"b":{"p":50},"c":3}') = 75, 'percentage: daily and percent items only');
create or replace function t_err(q text, e text, m text) returns void language plpgsql as $$ begin
  begin execute q; exception when others then if sqlerrm like '%' || e || '%' then raise notice 'ok %', m; return; end if; raise exception 'FAIL % : %', m, sqlerrm; end;
  raise exception 'FAIL allowed: %', m; end $$;
grant execute on function t_err(text, text, text) to authenticated;
set role authenticated;
-- الرابط
select t_as(2);  -- المربّي
select t_err($q$ select murtaqa_member_code('main','y1',false) $q$, 'mb guardian', 'link: guardian consent required');
select t_err($q$ select murtaqa_member_code('main','y3',true) $q$, 'mb level', 'link: not for بنيان');
select t_err($q$ select murtaqa_member_code('main','y5',true) $q$, 'mb level', 'link: not for a member who left');
select t_err($q$ select murtaqa_member_code('main','y4',true) $q$, 'forbidden', 'link: not for another mentor''s member');
reset role; insert into docs_private (org, path, data) values ('main', 'members/y1', jsonb_build_object('birth_date', to_char(now() - interval '17 years', 'YYYY-MM-DD'))) on conflict (org, path) do update set data = docs_private.data || excluded.data; set role authenticated; select t_as(2);
select t_err($q$ select murtaqa_member_code('main','y1',true) $q$, 'mb age', 'link: not under 18 by the recorded birth date');
reset role; update docs_private set data = data || jsonb_build_object('birth_date', to_char(now() - interval '18 years 2 days', 'YYYY-MM-DD')) where path = 'members/y1'; set role authenticated; select t_as(2);
insert into k values ('old', murtaqa_member_code('main','y1',true)); insert into k values ('y1', murtaqa_member_code('main','y1',true)), ('y2', murtaqa_member_code('main','y2',true));
select t_ok(murtaqa_claim_member('main', (select v from k where n = 'y1'))->>'error' = 'mentor', 'the mentor opening the link by mistake does not take it');
select t_as(3); select t_err($q$ select murtaqa_member_code('main','y1',true) $q$, 'forbidden', 'link: not by the assistant');
select t_as(6); select t_err($q$ select murtaqa_member_code('main','y1',true) $q$, 'forbidden', 'link: not by the activities officer');
select t_as2(1);
select t_ok(murtaqa_claim_member('main', (select v from k where n = 'old'))->>'error' = 'code', 'replaced link is dead');
select t_ok(murtaqa_claim_member('inb', (select v from k where n = 'y1'))->>'error' = 'code', 'link of one organisation does not work in another');
select t_ok(murtaqa_claim_member('main', (select v from k where n = 'y1'))->>'member' = 'سعد', 'member claims his link');
select t_ok(murtaqa_claim_member('main', (select v from k where n = 'y2'))->>'error' = 'other', 'one account, one member');
select t_as2(2); select t_ok(murtaqa_claim_member('main', (select v from k where n = 'y1'))->>'error' = 'code', 'link works once');
select t_ok(murtaqa_claim_member('main', (select v from k where n = 'y2'))->>'id' = 'main', 'second member');
-- ما يقرؤه المتربّي
select t_as2(1);
select t_ok((select count(*) from docs) = 0, 'member reads no document at all');
select t_ok(murtaqa_private('main','members') = '{}' and murtaqa_private('main','staff') = '{}', 'member reads no personal data');
select t_ok(not murtaqa_is_member('main') and not murtaqa_in_org('main'), 'member account is not an organisation member');
select t_ok(murtaqa_my_orgs()->0->>'rel' = 'mutarabbi' and (murtaqa_my_orgs()->0->>'mine')::boolean and not (murtaqa_my_orgs()->0->>'admin')::boolean, 'my orgs: as mutarabbi');
select t_ok(jsonb_array_length(murtaqa_start()) = 1, 'no trial space is opened for him');
select t_no($q$ insert into docs (org, path, data) values ('main','sessions/zz','{"group_id":"g1"}') $q$, 'member writes no session');
select t_no($q$ insert into docs (org, path, data) values ('main','lessons/zz','{"title":"x"}') $q$, 'member writes no lesson');
select t_no($q$ insert into docs (org, path, data) values ('main','visits/zz','{"by_id":"00000000-0000-0000-0000-000000000101"}') $q$, 'member writes no visit');
select t_no($q$ select 1 from member_wards $q$, 'wards table closed'); select t_no($q$ select 1 from member_links $q$, 'links table closed'); select t_no($q$ select 1 from member_asks $q$, 'asks table closed');
select t_ok(murtaqa_mine('main')->>'name' = 'سعد' and murtaqa_mine('main')->>'group' = 'السنابل' and murtaqa_mine('main')->'mentors' = '["المربّي فلان"]', 'his page: name, group, mentor');
select t_ok(jsonb_array_length(murtaqa_mine('main')->'attendance') = 1 and murtaqa_mine('main')->'attendance'->0->>'state' = 'حاضر', 'his page: own attendance');
select t_ok(murtaqa_mine('main')::text !~ 'سرّ|خاصّة|زيد|0555|0999', 'his page: no notes, no colleagues, no phones');
select t_ok(murtaqa_mb_group('main','g1') is null and murtaqa_mb_summary('main') = '[]', 'member cannot read the group''s wards');
-- الحفظ والإرسال
select t_ok(murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date, '{"fajr":[true,true,false,false,false,false,false],"prayers":{"p":80},"dawah":2,"quran":null}')->>'status' = 'draft', 'saves day by day');
select t_err($q$ select murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date + 7, '{}') $q$, 'mb week', 'not a future week');
select t_err($q$ select murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date - 14, '{}') $q$, 'mb week', 'not an old week');
select t_err($q$ select murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date, '{"fajr":"<b>x</b>"}') $q$, 'bad ward', 'only the ward''s own shape');
select t_err($q$ select murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date, '{"fajr":[true]}') $q$, 'bad ward', 'seven days exactly');
select t_as(2); select t_ok(murtaqa_mb_group('main','g1')->'wards' = '[]' and murtaqa_mb_group('main','g1')->'links'->>'y1' = 'on', 'unsent ward stays with the member');
select t_as2(1); select t_ok(murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date, '{"fajr":[true,true,true,true,true,true,true],"prayers":{"p":50}}', true)->>'status' = 'sent', 'sends');
select t_err($q$ select murtaqa_mb_review('main','y1',(murtaqa_mine('main')->>'week')::date,true,null,'x') $q$, 'forbidden', 'member cannot review himself');
select t_err($q$ select murtaqa_mb_ask('main','g1','x') $q$, 'forbidden', 'member cannot write to the group');
select t_no($q$ select 1 where murtaqa_mb_role('main','g1') is not null $q$, 'inner role function closed');
-- المراجعة
select t_as(4);  -- رئيس النادي: نسب فقط
select t_ok(murtaqa_mb_group('main','g1')->>'role' = 'lead' and not murtaqa_mb_group('main','g1') ? 'wards', 'club head: no day details');
select t_ok(murtaqa_mb_summary('main')->0->>'sent' = '1' and murtaqa_mb_summary('main')->0->>'linked' = '2', 'club head: group figures');
select t_err($q$ select murtaqa_mb_review('main','y1','2026-12-30',true,null,'x') $q$, 'forbidden', 'club head does not review');
select t_as(9); select t_ok(murtaqa_mb_group('main','g1') is null and murtaqa_mb_summary('main') = '[]', 'other club head: nothing');
select t_as(6); select t_ok(murtaqa_mb_group('main','g1') is null, 'activities officer: nothing');
select t_as(8); select t_ok(murtaqa_mb_group('main','g1') is null, 'suspended mentor: nothing');
select t_as(2);
insert into k select 'seen', murtaqa_mb_group('main','g1')->'wards'->0->>'seen'; insert into k select 'week', murtaqa_mb_group('main','g1')->>'week';
select t_ok(murtaqa_mb_group('main','g1')->'wards'->0->>'pct' = '75' and murtaqa_mb_summary('main')->0->>'wait' = '1', 'mentor sees what was sent');
select t_ok(murtaqa_mb_review('main','y1',(select v from k where n = 'week')::date,true,null,'2020-01-01') = 'changed', 'review: warned when the ward changed meanwhile');
select t_err($q$ select murtaqa_mb_review('main','y1',(select v from k where n = 'week')::date,false,' ',(select v from k where n = 'seen')) $q$, 'mb note', 'return needs a note');
select t_ok(murtaqa_mb_review('main','y1',(select v from k where n = 'week')::date,false,'راجع يوم الثلاثاء',(select v from k where n = 'seen')) = 'ok', 'mentor returns it with a note');
select murtaqa_mb_ask('main','g1','احفظ الحديث الثاني');
select t_as2(1);
select t_ok(murtaqa_mine('main')->'wards'->0->>'status' = 'returned' and murtaqa_mine('main')->'wards'->0->>'note' = 'راجع يوم الثلاثاء' and murtaqa_mine('main')->'ask'->>'txt' = 'احفظ الحديث الثاني', 'member sees the note and what is asked');
select t_ok(murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date, '{"fajr":[true,true,true,true,true,true,false],"prayers":{"p":50}}', true)->>'status' = 'sent', 'member resends');
select t_as(3); select t_ok(murtaqa_mb_review('main','y1',(select v from k where n = 'week')::date,true,'أحسنت',(murtaqa_mb_group('main','g1')->'wards'->0->>'seen')) = 'ok', 'assistant reviews (he records the session too)');
select t_as2(1); select t_err($q$ select murtaqa_mine_save('main', (murtaqa_mine('main')->>'week')::date, '{"fajr":[true,true,true,true,true,true,true]}', true) $q$, 'mb closed', 'reviewed ward is closed');
select t_as2(2); select t_ok(murtaqa_mine('main')->'wards' = '[]' and murtaqa_mine('main')->'attendance'->0->>'state' = 'غائب', 'the colleague sees only his own');
-- مربٍّ هو متربٍّ في فوج آخر
select t_as(1); insert into k values ('dual', murtaqa_member_code('main','y4',true)); select t_as(2); select t_ok(murtaqa_claim_member('main', (select v from k where n = 'dual'))->>'member' = 'بعيد', 'a mentor may be a member of another group');
select t_ok(murtaqa_my_orgs()->0->>'rel' = 'member' and (murtaqa_my_orgs()->0->>'mine')::boolean, '... and keeps his role');
-- الانتقال والفكّ والحذف
reset role; update docs set data = data || '{"group_id":"g2"}' where path = 'members/y2';
set role authenticated; select t_as2(2); select t_ok((murtaqa_mine('main')->>'off')::boolean, 'moved to بنيان: page closes'); select t_err($q$ select murtaqa_mine_save('main', current_date, '{}') $q$, 'forbidden', '... and no saving');
select t_as(3); select t_err($q$ select murtaqa_member_unlink('main','y1') $q$, 'forbidden', 'assistant does not unlink');
select t_as(2); select murtaqa_member_unlink('main','y1');
select t_as2(1); select t_ok(murtaqa_mine('main') is null and murtaqa_my_orgs() = '[]', 'unlinked: nothing left');
reset role;
select t_ok((select count(*) from member_wards where member_id = 'y1' and status = 'reviewed') = 1, 'reviewed ward is kept');
delete from docs where path = 'members/y1'; select t_ok(not exists (select 1 from member_wards where member_id = 'y1'), 'deleted member: ward deleted');
delete from auth.users where id = '00000000-0000-0000-0000-000000000102'; select t_ok(not exists (select 1 from member_links where member_id = 'y2'), 'deleted account: link deleted');
select t_ok((select bool_and(relrowsecurity) from pg_class where relname like 'member\_%' and relkind = 'r'), 'row security on the new tables');
select t_ok(not exists (select 1 from pg_proc p where proname like 'murtaqa%' and pronamespace = 'public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')
  and proname in ('murtaqa_mine','murtaqa_mine_save','murtaqa_mb_group','murtaqa_mb_review','murtaqa_mb_ask','murtaqa_mb_summary','murtaqa_member_code','murtaqa_claim_member','murtaqa_mb_ok','murtaqa_my_orgs')), 'closed to visitors');
