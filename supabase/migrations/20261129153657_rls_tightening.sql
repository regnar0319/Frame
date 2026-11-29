-- =====================================================================
-- RLS tightening + missing server functions
-- Apply BEFORE anyone builds API routes that write to these tables.
-- Create with: npx supabase migration new rls_tightening  (paste this in)
-- Afterwards: db push, then `npm run gen:types` and commit types/database.ts
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Users must not be able to set flags, counters or verification fields.
--    Column-level privileges (RLS cannot restrict columns).
-- ---------------------------------------------------------------------
-- profiles: is_verified, *_count, profile_completeness, phone etc. are NOT user-editable
revoke update on public.profiles from authenticated;
grant  update (username, full_name, headline, primary_role, bio, avatar_url, cover_url,
               city, state, country, languages, ui_language, years_experience,
               availability, available_from, intents, onboarding_completed)
  on public.profiles to authenticated;

-- phone numbers were publicly readable via profiles; auth.users already stores the phone
alter table public.profiles drop column if exists phone;
create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into profiles (id, username, full_name, avatar_url)
  values (new.id,
          'user_' || substr(replace(new.id::text,'-',''),1,10),
          coalesce(new.raw_user_meta_data->>'full_name', split_part(new.email,'@',1), 'New member'),
          new.raw_user_meta_data->>'avatar_url');
  insert into wallets (profile_id) values (new.id);
  return new;
end $$;

-- posts / comments: no self-set like, comment or share counters
revoke insert, update on public.posts from authenticated;
grant  insert (author_id, kind, body, label, project_id, department_id, collective_id, visibility)
  on public.posts to authenticated;
grant  update (kind, body, label, project_id, department_id, collective_id, visibility)
  on public.posts to authenticated;

revoke insert, update on public.comments from authenticated;
grant  insert (post_id, author_id, parent_id, body) on public.comments to authenticated;
grant  update (body) on public.comments to authenticated;

-- connections: requester cannot insert as 'accepted'; addressee may only answer
revoke insert, update on public.connections from authenticated;
grant  insert (requester_id, addressee_id, note) on public.connections to authenticated;
grant  update (status, responded_at) on public.connections to authenticated;

-- notifications: users may only mark read. Rows are created by server code (service role).
revoke update on public.notifications from authenticated;
grant  update (is_read) on public.notifications to authenticated;

-- collectives: no self-set members_count
revoke insert on public.collectives from authenticated;
grant  insert (slug, name, focus, region, about, cover_url, created_by) on public.collectives to authenticated;

-- organizations: created only through create_organization(); admins cannot self-verify
revoke insert, update on public.organizations from authenticated;
grant  update (name, logo_url, about, website, city, state) on public.organizations to authenticated;
drop policy if exists "orgs insert" on public.organizations;

-- ---------------------------------------------------------------------
-- 2. Organization membership: nobody can add themselves to someone else's org
-- ---------------------------------------------------------------------
drop policy if exists "omembers write" on public.organization_members;
create policy "omembers insert" on public.organization_members for insert
  with check (is_org_member(organization_id, array['owner','admin']::org_role[]));
create policy "omembers update" on public.organization_members for update
  using      (is_org_member(organization_id, array['owner','admin']::org_role[]))
  with check (is_org_member(organization_id, array['owner','admin']::org_role[]));
create policy "omembers delete" on public.organization_members for delete
  using (is_org_member(organization_id, array['owner','admin']::org_role[]) or profile_id = auth.uid());
-- Known limitation: an admin can still change roles (including to owner). Tighten later if needed.

create or replace function public.create_organization(p_name text, p_slug text, p_about text default null, p_city text default null)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_slug !~ '^[a-z0-9-]{3,40}$' then raise exception 'invalid slug'; end if;
  insert into organizations (name, slug, about, city, created_by)
  values (trim(p_name), p_slug, p_about, p_city, v_uid) returning id into v_id;
  insert into organization_members (organization_id, profile_id, role) values (v_id, v_uid, 'owner');
  return v_id;
end $$;
revoke execute on function public.create_organization(text, text, text, text) from public, anon;

-- ---------------------------------------------------------------------
-- 3. Conversations: clients cannot insert these tables directly
-- ---------------------------------------------------------------------
-- PRODUCT DECISION (currently): any signed-in, non-blocked user can message any other.
-- To require a connection first, add the check inside this function.
create or replace function public.start_conversation(p_recipient uuid)
returns uuid language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_id uuid;
begin
  if v_uid is null then raise exception 'not authenticated'; end if;
  if p_recipient = v_uid then raise exception 'cannot message yourself'; end if;
  if exists (select 1 from blocks
             where (blocker_id = v_uid and blocked_id = p_recipient)
                or (blocker_id = p_recipient and blocked_id = v_uid)) then
    raise exception 'not allowed';
  end if;
  select c.id into v_id from conversations c
   where c.kind = 'direct'
     and exists (select 1 from conversation_members m where m.conversation_id = c.id and m.profile_id = v_uid)
     and exists (select 1 from conversation_members m where m.conversation_id = c.id and m.profile_id = p_recipient)
   limit 1;
  if v_id is null then
    insert into conversations (kind) values ('direct') returning id into v_id;
    insert into conversation_members (conversation_id, profile_id) values (v_id, v_uid), (v_id, p_recipient);
  end if;
  return v_id;
end $$;
revoke execute on function public.start_conversation(uuid) from public, anon;

-- ---------------------------------------------------------------------
-- 4. Credits: nobody verifies their own claim; status cannot be forced on insert
-- ---------------------------------------------------------------------
create or replace function public.guard_credit_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_owner boolean;
begin
  if v_uid is null then return new; end if;               -- service role / migrations
  if tg_op = 'INSERT' then
    new.status := 'pending'; new.verified_by := null; new.verified_at := null;
    return new;
  end if;
  if new.project_id <> old.project_id or new.profile_id <> old.profile_id
     or new.created_by is distinct from old.created_by then
    raise exception 'credit ownership fields are immutable';
  end if;
  if new.status is not distinct from old.status then
    new.verified_by := old.verified_by; new.verified_at := old.verified_at;
    return new;
  end if;
  select exists (select 1 from projects p where p.id = new.project_id
                 and (p.owner_id = v_uid or (p.organization_id is not null and is_org_member(p.organization_id))))
    into v_owner;
  if new.status = 'verified' then
    if old.created_by = old.profile_id then
      -- self-claimed credit: only the project side may verify, never the claimant
      if not v_owner or v_uid = old.profile_id then
        raise exception 'a self-claimed credit must be verified by the project owner';
      end if;
    else
      -- credit assigned by the project side: the credited person (or another owner-side member) confirms
      if v_uid <> old.profile_id and not v_owner then raise exception 'not allowed'; end if;
      if v_uid = old.created_by then raise exception 'the creator cannot verify their own assignment'; end if;
    end if;
    new.verified_by := v_uid; new.verified_at := now();
  elsif new.status = 'disputed' then
    if v_uid <> old.profile_id and not v_owner then raise exception 'not allowed'; end if;
    new.verified_by := null; new.verified_at := null;
  else
    raise exception 'status cannot be reset to pending';
  end if;
  return new;
end $$;
create trigger trg_guard_credit before insert or update on public.project_credits
  for each row execute function public.guard_credit_write();
revoke execute on function public.guard_credit_write() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 5. Recommendations: only the recipient approves; edits by the author reset to pending
-- ---------------------------------------------------------------------
create or replace function public.guard_recommendation_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid();
begin
  if v_uid is null then return new; end if;
  if tg_op = 'INSERT' then new.status := 'pending'; return new; end if;
  if new.author_id <> old.author_id or new.recipient_id <> old.recipient_id then
    raise exception 'author and recipient are immutable';
  end if;
  if v_uid = old.recipient_id then
    new.body := old.body;                                  -- recipient may only change status
  elsif v_uid = old.author_id then
    if new.status is distinct from old.status then
      raise exception 'only the recipient can approve or hide a recommendation';
    end if;
    if new.body is distinct from old.body then new.status := 'pending'; end if;
  else
    raise exception 'not allowed';
  end if;
  return new;
end $$;
create trigger trg_guard_recommendation before insert or update on public.recommendations
  for each row execute function public.guard_recommendation_write();
revoke execute on function public.guard_recommendation_write() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 6. Applications: applicants can only withdraw; recruiter notes become a private table
-- ---------------------------------------------------------------------
alter table public.job_applications drop column if exists recruiter_note;   -- applicants could read it

create table public.application_notes (
  id uuid primary key default gen_random_uuid(),
  application_id uuid not null references public.job_applications(id) on delete cascade,
  author_id uuid not null references public.profiles(id) on delete cascade,
  body text not null,
  created_at timestamptz default now()
);
alter table public.application_notes enable row level security;
create policy "notes read" on public.application_notes for select using (
  exists (select 1 from job_applications a join jobs j on j.id = a.job_id
          where a.id = application_id and is_org_member(j.organization_id)));
create policy "notes insert" on public.application_notes for insert with check (
  author_id = auth.uid() and
  exists (select 1 from job_applications a join jobs j on j.id = a.job_id
          where a.id = application_id and is_org_member(j.organization_id)));
create policy "notes delete" on public.application_notes for delete using (author_id = auth.uid());

drop policy if exists "apps insert" on public.job_applications;
create policy "apps insert" on public.job_applications for insert
  with check (applicant_id = auth.uid()
              and exists (select 1 from jobs j where j.id = job_id and j.status = 'open'));

create or replace function public.guard_application_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_org uuid;
begin
  if v_uid is null then return new; end if;
  if tg_op = 'INSERT' then new.status := 'submitted'; new.interview_at := null; return new; end if;
  if new.job_id <> old.job_id or new.applicant_id <> old.applicant_id
     or new.cover_note is distinct from old.cover_note then
    raise exception 'application fields are immutable';
  end if;
  select organization_id into v_org from jobs where id = old.job_id;
  if is_org_member(v_org) then
    if new.status = 'withdrawn' and old.status <> 'withdrawn' then
      raise exception 'only the applicant can withdraw';
    end if;
    return new;
  elsif v_uid = old.applicant_id then
    if (new.status = 'withdrawn' or new.status = old.status)
       and new.interview_at is not distinct from old.interview_at then
      return new;
    end if;
    raise exception 'applicants may only withdraw their application';
  end if;
  raise exception 'not allowed';
end $$;
create trigger trg_guard_application before insert or update on public.job_applications
  for each row execute function public.guard_application_write();
revoke execute on function public.guard_application_write() from public, anon, authenticated;

create or replace function public.guard_position_application_write() returns trigger
language plpgsql security definer set search_path = public as $$
declare v_uid uuid := auth.uid(); v_owner boolean;
begin
  if v_uid is null then return new; end if;
  if tg_op = 'INSERT' then new.status := 'submitted'; return new; end if;
  if new.position_id <> old.position_id or new.applicant_id <> old.applicant_id
     or new.message is distinct from old.message then
    raise exception 'application fields are immutable';
  end if;
  select exists (select 1 from project_positions pp join projects p on p.id = pp.project_id
                 where pp.id = old.position_id
                   and (p.owner_id = v_uid or (p.organization_id is not null and is_org_member(p.organization_id))))
    into v_owner;
  if v_owner then return new; end if;
  if v_uid = old.applicant_id and (new.status = 'withdrawn' or new.status = old.status) then return new; end if;
  raise exception 'applicants may only withdraw their application';
end $$;
create trigger trg_guard_position_application before insert or update on public.position_applications
  for each row execute function public.guard_position_application_write();
revoke execute on function public.guard_position_application_write() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- 7. Introductions: recipient may only accept or decline
-- ---------------------------------------------------------------------
create or replace function public.guard_introduction_write() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  if auth.uid() is null then return new; end if;
  if new.sender_id <> old.sender_id or new.recipient_id <> old.recipient_id
     or new.message is distinct from old.message or new.credits_spent <> old.credits_spent then
    raise exception 'introduction fields are immutable';
  end if;
  if new.status is distinct from old.status then
    if new.status not in ('accepted','declined') then raise exception 'invalid status'; end if;
    new.responded_at := now();
  else
    new.responded_at := old.responded_at;
  end if;
  return new;
end $$;
create trigger trg_guard_introduction before update on public.introductions
  for each row execute function public.guard_introduction_write();
revoke execute on function public.guard_introduction_write() from public, anon, authenticated;