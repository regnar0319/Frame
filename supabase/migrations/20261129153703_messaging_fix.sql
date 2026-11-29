-- =====================================================================
-- Messaging fix: the original policies on conversation_members referenced
-- conversation_members itself, which makes Postgres raise
-- "infinite recursion detected in policy". Membership is now checked through a
-- SECURITY DEFINER helper that bypasses RLS on that lookup only.
-- Apply AFTER rls_tightening.sql (it provides start_conversation()).
-- =====================================================================

create or replace function public.is_conversation_member(p_conv uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from conversation_members m
                 where m.conversation_id = p_conv and m.profile_id = auth.uid());
$$;
revoke execute on function public.is_conversation_member(uuid) from public, anon;

drop policy if exists "members read" on public.conversation_members;
drop policy if exists "convos read"  on public.conversations;
drop policy if exists "msgs read"    on public.messages;
drop policy if exists "msgs insert"  on public.messages;

create policy "members read" on public.conversation_members for select
  using (profile_id = auth.uid() or public.is_conversation_member(conversation_id));
create policy "convos read" on public.conversations for select
  using (public.is_conversation_member(id));
create policy "msgs read" on public.messages for select
  using (public.is_conversation_member(conversation_id));
create policy "msgs insert" on public.messages for insert
  with check (sender_id = auth.uid() and public.is_conversation_member(conversation_id));

-- live chat: add messages to the realtime publication (skip if already there)
do $$
begin
  if not exists (select 1 from pg_publication_tables
                 where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'messages') then
    alter publication supabase_realtime add table public.messages;
  end if;
end $$;