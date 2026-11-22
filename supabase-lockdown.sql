-- Run this ONCE in the Supabase SQL editor, after the Knight backend has started and created its tables.
-- Run it again if you ever add tables.
--
-- Why: Supabase automatically exposes tables in the "public" schema to anyone who has the publishable key (which is public).
-- Knight's backend connects directly as the database owner, so it does not need that. Locking it down means nobody can read
-- the users table (names, password hashes) through Supabase's REST API.
do $$
declare r record;
begin
  for r in select tablename from pg_tables where schemaname = 'public' loop
    execute format('alter table public.%I enable row level security', r.tablename);   -- no policies = anon and logged-in roles see nothing
  end loop;
end $$;
revoke all on all tables    in schema public from anon, authenticated;
revoke all on all sequences in schema public from anon, authenticated;
revoke all on all functions in schema public from anon, authenticated;
alter default privileges in schema public revoke all on tables    from anon, authenticated;
alter default privileges in schema public revoke all on sequences from anon, authenticated;
alter default privileges in schema public revoke all on functions from anon, authenticated;
