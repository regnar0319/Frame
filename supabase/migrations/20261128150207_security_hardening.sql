-- =====================================================================
-- Security hardening (follows 0001_initial_schema.sql)
-- 1. Pin search_path on every function
-- 2. Make counter/stats triggers SECURITY DEFINER so they can update other users' rows
--    (RLS would otherwise silently block e.g. "like someone else's post" from updating likes_count)
-- 3. Remove EXECUTE from API roles on trigger-only and internal functions
-- 4. Remove anonymous EXECUTE on signed-in-only RPCs
-- 5. Move pg_trgm / pgcrypto out of the public schema (only if they are in public)
-- 6. Keep conversations.last_message_at current (needed for the unread badge)
-- =====================================================================

-- 1. search_path on invoker functions
alter function public.set_updated_at()                     set search_path = public;
alter function public.get_feed(text, integer, timestamptz) set search_path = public;
alter function public.unread_conversations_count()         set search_path = public;
alter function public.search_professionals(text, smallint, text, integer, text[], availability_status, boolean, text, integer, integer)
  set search_path = public;

-- 2. trigger functions that write to other users' rows -> SECURITY DEFINER
alter function public.bump_follow_counts()      security definer set search_path = public;
alter function public.bump_collective_members() security definer set search_path = public;
alter function public.bump_like_counts()        security definer set search_path = public;
alter function public.bump_comment_counts()     security definer set search_path = public;
alter function public.bump_share_counts()       security definer set search_path = public;
alter function public.trg_refresh_stats()       security definer set search_path = public;

-- 3. trigger-only / internal functions must not be callable through the API
--    (triggers still fire: EXECUTE is only checked when a trigger is created)
revoke execute on function public.bump_follow_counts()      from public, anon, authenticated;
revoke execute on function public.bump_collective_members() from public, anon, authenticated;
revoke execute on function public.bump_like_counts()        from public, anon, authenticated;
revoke execute on function public.bump_comment_counts()     from public, anon, authenticated;
revoke execute on function public.bump_share_counts()       from public, anon, authenticated;
revoke execute on function public.trg_refresh_stats()       from public, anon, authenticated;
revoke execute on function public.handle_new_user()         from public, anon, authenticated;
-- call from the server with the service-role client after profile edits:
--   admin.rpc('refresh_profile_stats', { p: userId })
revoke execute on function public.refresh_profile_stats(uuid) from public, anon, authenticated;
grant  execute on function public.refresh_profile_stats(uuid) to service_role;

-- 4. signed-in-only RPCs: no anonymous access (each checks auth.uid() / org membership internally)
revoke execute on function public.saved_by_departments(uuid)             from public, anon;
revoke execute on function public.recruiter_stats(uuid)                  from public, anon;
revoke execute on function public.hiring_pipeline(uuid)                  from public, anon;
revoke execute on function public.match_talent_for_job(uuid, integer)    from public, anon;
revoke execute on function public.spend_credits(text, uuid, text)        from public, anon;
-- is_org_member() stays callable: RLS policies evaluate it for every role, and it only
-- returns whether the CALLER is a member (false for anonymous users).

-- 5. extensions out of public
create schema if not exists extensions;
do $$
begin
  if exists (select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace
             where e.extname = 'pg_trgm' and n.nspname = 'public') then
    alter extension pg_trgm set schema extensions;
  end if;
  if exists (select 1 from pg_extension e join pg_namespace n on n.oid = e.extnamespace
             where e.extname = 'pgcrypto' and n.nspname = 'public') then
    alter extension pgcrypto set schema extensions;
  end if;
end $$;

-- 6. keep last_message_at current (drives unread_conversations_count)
create or replace function public.touch_conversation() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  update conversations set last_message_at = new.created_at where id = new.conversation_id;
  return null;
end $$;
create trigger trg_touch_conversation after insert on public.messages
  for each row execute function public.touch_conversation();
revoke execute on function public.touch_conversation() from public, anon, authenticated;