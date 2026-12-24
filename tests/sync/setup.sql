-- يُنفَّذ بعد ملفّات SQL الفعليّة (tests/private_test.sh sync): يسجّل الإشعارات بدل إرسالها
create table public.notelog (path text, op text);
create or replace function public.murtaqa_notify_assign() returns trigger language plpgsql as $fn$
begin
  if coalesce(current_setting('murtaqa.sync', true), '') = 'on' then return new; end if;
  insert into public.notelog values (new.path, tg_op); return new;
end $fn$;
insert into docs(path,data) values
 ('staff/p1','{"name":"مربٍّ","group_id":"g1","phone":"0550"}'),
 ('clubs/c2','{"name":"نادي السحابة","z":1,"a":[1,2]}'),
 ('sessions/s1','{"group_id":"g1","date":"2026-12-01","session_no":1}'),
 ('visits/v1','{"group_id":"g1","score":80}'),
 ('tasks/t1','{"title":"مهمة","assignee_id":"u9"}'),
 ('access/x','{"role":"admin"}');
