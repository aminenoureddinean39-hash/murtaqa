-- =====================================================================
--  مُرتقى — إعداد قاعدة البيانات في Supabase
--  يُنفَّذ مرّة واحدة: لوحة Supabase ← SQL Editor ← New query ← الصق ← Run
--  يمكن إعادة تنفيذه دون ضرر (لا يحذف بيانات).
-- =====================================================================

-- 1) جدول واحد يحفظ وثائق المنظومة كلّها بمسارها: «المجموعة/المعرّف»
create table if not exists public.docs (
  path       text primary key check (path ~ '^[A-Za-z0-9_]+/[A-Za-z0-9_|:.\-]+$' and length(path) <= 200),
  col        text generated always as (split_part(path, '/', 1)) stored,
  data       jsonb not null default '{}'::jsonb check (pg_column_size(data) < 400000),
  updated_at timestamptz not null default now(),
  updated_by uuid default auth.uid()
);
create index if not exists docs_col_idx on public.docs (col);

-- 2) مالك المنظومة (الإدارة العامة الأصلية). لا يُقرأ ولا يُكتب من التطبيق.
create table if not exists public.app_owner (uid uuid primary key);
alter table public.app_owner enable row level security;
revoke all on public.app_owner from anon, authenticated;

-- 3) دوالّ الصلاحية (تعمل بصلاحية مُنشئها لتقرأ الجداول دون أن تفتحها)
create or replace function public.murtaqa_is_owner() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.app_owner where uid = auth.uid());
$$;

-- عضو = له وثيقة نطاق في access وليست موقوفة
create or replace function public.murtaqa_is_member() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.docs
    where path = 'access/' || auth.uid()::text
      and coalesce(data->>'status', 'active') <> 'suspended');
$$;

-- يدير الصلاحيات: المالك، أو من أُسندت إليه «الإدارة العامة»
create or replace function public.murtaqa_is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select public.murtaqa_is_owner() or exists (select 1 from public.docs
    where path = 'access/' || auth.uid()::text
      and coalesce(data->>'status', 'active') <> 'suspended'
      and data->>'role' = 'admin');
$$;

revoke all on function public.murtaqa_is_owner(), public.murtaqa_is_member(), public.murtaqa_is_admin() from public, anon;
grant execute on function public.murtaqa_is_owner(), public.murtaqa_is_member(), public.murtaqa_is_admin() to authenticated;

-- 4) ختم التعديل: من عدّل ومتى (لا يُزوَّر من التطبيق)
create or replace function public.murtaqa_stamp() returns trigger
language plpgsql set search_path = public as $$
begin
  new.updated_at := now();
  new.updated_by := auth.uid();
  return new;
end $$;
drop trigger if exists docs_stamp on public.docs;
create trigger docs_stamp before insert or update on public.docs
  for each row execute function public.murtaqa_stamp();
revoke execute on function public.murtaqa_stamp() from public, anon, authenticated;

-- 5) سياسات الوصول على مستوى الصفوف
alter table public.docs enable row level security;
revoke all on public.docs from anon;
grant select, insert, update, delete on public.docs to authenticated;
-- TRUNCATE لا تخضع لـ RLS: تُنزع مع ما لا يلزم التطبيق
revoke truncate, references, trigger on public.docs from authenticated, anon;

drop policy if exists docs_read   on public.docs;
drop policy if exists docs_insert on public.docs;
drop policy if exists docs_update on public.docs;
drop policy if exists docs_delete on public.docs;

-- القراءة: الأعضاء والمالك يقرؤون المنظومة؛ وكلّ مستخدم يرى نطاقه وطلبه هو
create policy docs_read on public.docs for select to authenticated using (
  public.murtaqa_is_owner() or public.murtaqa_is_member()
  or path = 'access/' || auth.uid()::text
  or path = 'access_requests/' || auth.uid()::text
);

-- الكتابة:
--   • access (النطاقات): الإدارة وحدها
--   • access_requests: كلّ مستخدم يكتب طلبه هو وحده، والإدارة تحذف الطلبات
--   • ما سواهما: الأعضاء غير الموقوفين والمالك
create policy docs_insert on public.docs for insert to authenticated with check (
  case col
    when 'access' then public.murtaqa_is_admin()
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
    else public.murtaqa_is_owner() or public.murtaqa_is_member()
  end
);
create policy docs_update on public.docs for update to authenticated
  using (
    case col
      when 'access' then public.murtaqa_is_admin()
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
      else public.murtaqa_is_owner() or public.murtaqa_is_member()
    end)
  with check (
    case col
      when 'access' then public.murtaqa_is_admin()
      when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
      else public.murtaqa_is_owner() or public.murtaqa_is_member()
    end);
create policy docs_delete on public.docs for delete to authenticated using (
  case col
    when 'access' then public.murtaqa_is_admin()
    when 'access_requests' then path = 'access_requests/' || auth.uid()::text or public.murtaqa_is_admin()
    else public.murtaqa_is_owner() or public.murtaqa_is_member()
  end
);

-- =====================================================================
--  الخطوة الأخيرة — بعد أن تنشئ حسابك أنت في التطبيق (مرّة واحدة):
--  غيّر البريد أدناه إلى بريدك، ثمّ نفّذ هذا السطر وحده:
--
--  insert into public.app_owner (uid)
--    select id from auth.users where email = 'ضع-بريدك-هنا@example.com'
--    on conflict do nothing;
-- =====================================================================
