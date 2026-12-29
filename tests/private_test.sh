#!/bin/sh
# يشغّل قاعدة Postgres مؤقّتة، ويبني عليها ملفّات SQL نفسها، ثمّ يختبر عزل البيانات الشخصيّة. يُشغَّل بصلاحية root.
# tests/private_test.sh member : حساب المتربّي من المتصفّح إلى القاعدة (يحتاج pg وPlaywright، وبعد tools/build_web.py)
# tests/private_test.sh sync : اختبار المزامنة على القاعدة نفسها (يحتاج حزمة pg في NODE_PATH)
cd "$(dirname "$0")/.." || exit 1
B=$(ls -d /usr/lib/postgresql/*/bin | tail -1); T=$(mktemp -d /tmp/mqpg.XXXXXX); R=$(mktemp -d /tmp/mqsql.XXXXXX)
cp -r web-src tests "$R/"; chmod -R a+rX "$R"; chown postgres "$T"
run() { su postgres -s /bin/sh -c "$1"; }
trap 'run "$B/pg_ctl -D $T/d -m immediate stop" >/dev/null 2>&1; rm -rf "$T" "$R"' EXIT
run "$B/initdb -D $T/d -A trust" >/dev/null && run "$B/pg_ctl -D $T/d -w -o '-p 5499 -k $T -c listen_addresses=' -l $T/log start" >/dev/null || exit 1
cat > "$R/pre.sql" <<'Q'
create role anon; create role authenticated; create role service_role bypassrls;
create schema auth; create schema extensions; create schema net;
grant usage on schema auth, public to anon, authenticated;
create function extensions.gen_random_bytes(int) returns bytea language sql as $$ select decode(repeat(md5(random()::text), 4), 'hex') $$;
grant usage on schema extensions to authenticated;
create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz, raw_user_meta_data jsonb);
create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.uid', true), '')::uuid $$;
create function net.http_post(url text, body jsonb default null, params jsonb default null, headers jsonb default null, timeout_milliseconds int default 1) returns bigint language sql as 'select 1::bigint';
Q
sed -i '/create extension/d' "$R"/web-src/supabase.sql
if [ "$1" = member ]; then
  run "cd $R && psql -h $T -p 5499 -v ON_ERROR_STOP=1 -q -f pre.sql -f web-src/supabase.sql -f web-src/orgs.sql -f web-src/seats.sql -f web-src/seat_email.sql -f web-src/private.sql -f web-src/rules.sql -f web-src/member.sql -f web-src/alerts.sql" >/dev/null 2>&1 || exit 1
  chmod 755 "$T"; PGHOST="$T" PGPORT=5499 PGDATABASE=postgres node tests/member_test.js; exit $?
fi
if [ "$1" = sync ]; then
  run "cd $R && psql -h $T -p 5499 -v ON_ERROR_STOP=1 -q -f pre.sql -f web-src/supabase.sql -f web-src/orgs.sql -f web-src/seats.sql -f web-src/seat_email.sql -f web-src/private.sql -f web-src/rules.sql -f web-src/member.sql -f web-src/alerts.sql -f tests/sync/setup.sql" >/dev/null 2>&1 || exit 1
  chmod 755 "$T"; PGHOST="$T" PGPORT=5499 PGDATABASE=postgres node tests/sync/sync_test.js; exit $?
fi
cd "$R" && run "cd $R && psql -h $T -p 5499 -v ON_ERROR_STOP=1 -q -f pre.sql -f web-src/supabase.sql -f web-src/orgs.sql -f web-src/seats.sql -f web-src/seat_email.sql -f tests/private_test.sql -f web-src/rules.sql -f web-src/rules.sql -f tests/rules_test.sql -f web-src/member.sql -f web-src/member.sql -f tests/member_test.sql -f web-src/alerts.sql -f web-src/alerts.sql -f tests/alerts_test.sql" 2>&1 | grep -v "does not exist, skipping\|already exists\|^ *$" | sed 's/^psql:[^ ]* NOTICE:  //'
