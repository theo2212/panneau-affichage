#!/bin/bash
# Pile locale : Postgres, connexion (GoTrue), API (PostgREST) et passerelle. Voir installer.sh.
T=$(cd "$(dirname "$0")" && pwd); P=${PILE:-/tmp/pile}; export RACINE=$(dirname "$T"); cd $P; B=/usr/lib/postgresql/16/bin
pkill -f gt/auth; pkill -f dl/postgrest; pkill -f gw.mjs; sleep .3
[ -f pg/postmaster.pid ] && su postgres -c "$B/pg_ctl -D $P/pg -m immediate stop" >/dev/null 2>&1
rm -rf $P/pg; mkdir pg; chown postgres pg; chmod 755 $P
su postgres -c "$B/initdb -D $P/pg -U supabase_admin -A trust -E UTF8 --locale=C.UTF-8 >/dev/null && $B/pg_ctl -D $P/pg -o '-p 5544 -k /tmp -c listen_addresses=127.0.0.1' -w -l /tmp/pg.log start >/dev/null"
Q="psql -q -h 127.0.0.1 -p 5544 -v ON_ERROR_STOP=1"
$Q -U supabase_admin -d postgres <<'S'
create role postgres login createrole createdb bypassrls;
create role anon nologin; create role authenticated nologin; create role service_role nologin bypassrls;
create role authenticator login noinherit; grant anon, authenticated, service_role to authenticator;
create role supabase_auth_admin noinherit createrole login;
create schema auth authorization supabase_auth_admin; grant create on database postgres to supabase_auth_admin, postgres;
alter user supabase_auth_admin set search_path = 'auth';
create schema extensions; create extension pgcrypto schema extensions; grant usage on schema extensions to postgres, anon, authenticated, service_role;
alter schema public owner to postgres; grant usage on schema public to anon, authenticated, service_role;
alter default privileges for role postgres in schema public grant execute on functions to anon, authenticated, service_role;
S
set -a; GOTRUE_JWT_SECRET=secret-local-de-test-0123456789abcdef; GOTRUE_JWT_EXP=${JWT_EXP:-3600}; GOTRUE_JWT_AUD=authenticated; GOTRUE_JWT_ADMIN_ROLES=supabase_admin,service_role; GOTRUE_JWT_DEFAULT_GROUP_NAME=authenticated
GOTRUE_DB_DRIVER=postgres; DB_NAMESPACE=auth; DATABASE_URL=postgres://supabase_auth_admin@127.0.0.1:5544/postgres?sslmode=disable; GOTRUE_API_HOST=127.0.0.1; PORT=9999; API_EXTERNAL_URL=http://127.0.0.1:9999; GOTRUE_SITE_URL=http://127.0.0.1:8123
GOTRUE_EXTERNAL_EMAIL_ENABLED=true; GOTRUE_DISABLE_SIGNUP=false; GOTRUE_MAILER_AUTOCONFIRM=false; GOTRUE_LOG_LEVEL=warn; GOTRUE_DB_MIGRATIONS_PATH=$P/gt/migrations; GOTRUE_RATE_LIMIT_HEADER=; set +a
cd gt; ./auth migrate >/tmp/mig.log 2>&1 || tail -5 /tmp/mig.log; nohup ./auth serve >/tmp/auth.log 2>&1 & cd $P
sleep 2.5
$Q -U supabase_admin -d postgres -c "grant usage on schema auth to postgres, anon, authenticated, service_role; grant all on all tables in schema auth to postgres; grant execute on all functions in schema auth to public;"
$Q -U postgres -d postgres <<'S'
create schema cron; create table cron.job (jobname text, schedule text, command text);
create function cron.schedule(n text, s text, c text) returns bigint language sql as $$ insert into cron.job values (n, s, c); select 1::bigint $$;
create schema net; create table net.appels (id serial primary key, url text, fait boolean default false);
create function net.http_post(url text, body jsonb default '{}', params jsonb default '{}', headers jsonb default '{}', timeout_milliseconds int default 5000) returns bigint language sql as $$ insert into net.appels(url) values (url) returning id::bigint $$;
S
$Q -U postgres -d postgres -f $RACINE/supabase/schema.sql && $Q -U postgres -d postgres -f $RACINE/supabase/comptes.sql && $Q -U postgres -d postgres -f $RACINE/supabase/affiches.sql && $Q -U postgres -d postgres -f $RACINE/supabase/remarques.sql && $Q -U postgres -d postgres -f $RACINE/supabase/retirer.sql && $Q -U postgres -d postgres -f $RACINE/supabase/adresses.sql && { [ ! -f $RACINE/supabase/alertes.sql ] || $Q -U postgres -d postgres -f $RACINE/supabase/alertes.sql; } && $Q -U postgres -d postgres -f $RACINE/supabase/groupe.sql && $Q -U postgres -d postgres -f $RACINE/supabase/rgpd.sql && $Q -U postgres -d postgres -f $RACINE/supabase/officiels.sql && $Q -U postgres -d postgres -f $RACINE/supabase/repartition.sql && $Q -U postgres -d postgres -f $RACINE/supabase/lieux.sql && $Q -U postgres -d postgres -f $T/base.sql || exit 1
cat > pgrst.conf <<C
db-uri = "postgres://authenticator@127.0.0.1:5544/postgres"
db-schemas = "public"
db-anon-role = "anon"
jwt-secret = "secret-local-de-test-0123456789abcdef"
server-host = "127.0.0.1"
server-port = 3300
C
nohup dl/postgrest pgrst.conf >/tmp/pgrst.log 2>&1 &
nohup node --experimental-strip-types --no-warnings $T/gw.mjs >/tmp/gw.log 2>&1 &
sleep 1.5; echo pret
