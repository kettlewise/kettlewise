-- Kettlewise account database: one-off additions to run in the Supabase SQL editor (Database > SQL Editor).

-- 1. Keep-alive: the daily GitHub workflow calls this so the free project never pauses. It reads no table.
create or replace function public.kw_ping() returns timestamptz
language sql stable security invoker set search_path = '' as $$ select now() $$;
revoke all on function public.kw_ping() from public;
grant execute on function public.kw_ping() to anon, authenticated;
