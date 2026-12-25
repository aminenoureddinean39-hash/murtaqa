-- جدولة تذكير يوم الحصّة: السابعة بتوقيت غرينتش = الثامنة صباحًا بالجزائر. يُنفَّذ في Supabase وحدها
create extension if not exists pg_cron;
select cron.schedule('murtaqa-remind', '0 7 * * *', 'select public.murtaqa_remind()');
