create type public.payout_type as enum (
  'daily_wage',
  'post_project'
);

create type public.payout_status as enum (
  'logged',
  'approved',
  'paid',
  'pending',
  'released'
);

revoke usage on type public.payout_type, public.payout_status from public, anon;
grant usage on type public.payout_type, public.payout_status to authenticated;

create table public.project_payouts (
  id uuid primary key default gen_random_uuid(),
  project_id uuid not null references public.projects(id) on delete cascade,
  crew_member_id uuid not null references public.profiles(id) on delete restrict,
  recruiter_id uuid not null references public.profiles(id) on delete restrict,
  payout_type public.payout_type not null,
  day_rate numeric(12,2),
  days_worked integer,
  work_dates date[],
  milestone_title text,
  amount_inr numeric(12,2),
  total_inr numeric(14,2) generated always as (
    case
      when payout_type = 'daily_wage' then day_rate * days_worked
      else amount_inr
    end
  ) stored,
  status public.payout_status not null,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  approved_by uuid,
  approved_at timestamptz,
  paid_at timestamptz,
  released_at timestamptz,
  constraint project_payouts_daily_wage_fields_check check (
    payout_type <> 'daily_wage'
    or (
      day_rate is not null
      and day_rate > 0
      and days_worked is not null
      and days_worked between 1 and 366
      and work_dates is not null
      and cardinality(work_dates) = days_worked
      and milestone_title is null
      and amount_inr is null
    )
  ),
  constraint project_payouts_post_project_fields_check check (
    payout_type <> 'post_project'
    or (
      amount_inr is not null
      and amount_inr > 0
      and milestone_title is not null
      and char_length(milestone_title) between 2 and 120
      and day_rate is null
      and days_worked is null
      and work_dates is null
    )
  ),
  constraint project_payouts_status_by_type_check check (
    (payout_type = 'daily_wage' and status in ('logged', 'approved', 'paid'))
    or
    (payout_type = 'post_project' and status in ('pending', 'released'))
  ),
  constraint project_payouts_crew_recruiter_check
    check (crew_member_id <> recruiter_id)
);

create index project_payouts_project_id_idx
  on public.project_payouts (project_id);
create index project_payouts_crew_member_id_idx
  on public.project_payouts (crew_member_id);
create index project_payouts_recruiter_id_idx
  on public.project_payouts (recruiter_id);
create index project_payouts_status_idx
  on public.project_payouts (status);

create trigger trg_project_payouts_updated_at
  before update on public.project_payouts
  for each row execute function public.set_updated_at();

alter table public.project_payouts enable row level security;

revoke all on table public.project_payouts from public, anon, authenticated;
grant select, insert, delete on table public.project_payouts to authenticated;
revoke update on table public.project_payouts from public, anon, authenticated;

create function public.can_access_project_payout(
  p_project uuid,
  p_roles public.org_role[] default null
)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select auth.uid() is not null
    and exists (
      select 1
      from public.projects p
      where p.id = p_project
        and (
          p.owner_id = auth.uid()
          or (
            p.organization_id is not null
            and public.is_org_member(p.organization_id, p_roles)
          )
        )
    );
$$;

revoke all on function public.can_access_project_payout(
  uuid,
  public.org_role[]
) from public, anon;
grant execute on function public.can_access_project_payout(
  uuid,
  public.org_role[]
) to authenticated;

comment on function public.can_access_project_payout(uuid, public.org_role[]) is
  'Checks the authenticated caller''s project owner or organization membership for payout access.';

create function public.validate_project_payout_recruiter()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_owner_id uuid;
  v_organization_id uuid;
begin
  select p.owner_id, p.organization_id
    into v_owner_id, v_organization_id
    from public.projects p
   where p.id = new.project_id;

  if not found then
    raise exception 'project does not exist';
  end if;

  if new.recruiter_id is distinct from v_owner_id
     and (
       v_organization_id is null
       or not exists (
         select 1
           from public.organization_members m
          where m.organization_id = v_organization_id
            and m.profile_id = new.recruiter_id
            and m.role = any (
              array['owner', 'admin', 'recruiter']::public.org_role[]
            )
       )
     )
  then
    raise exception 'recruiter must be the project owner or an organization recruiter';
  end if;

  return new;
end;
$$;

revoke all on function public.validate_project_payout_recruiter()
  from public, anon, authenticated;

create trigger trg_validate_project_payout_recruiter
  before insert on public.project_payouts
  for each row execute function public.validate_project_payout_recruiter();

comment on function public.validate_project_payout_recruiter() is
  'Validates that each payout names its project owner or an organization payout manager as recruiter.';

create policy "project payouts read"
  on public.project_payouts for select to authenticated
  using (
    crew_member_id = auth.uid()
    or recruiter_id = auth.uid()
    or public.can_access_project_payout(project_id)
    or public.is_platform_admin()
  );

create policy "project payouts crew daily wage insert"
  on public.project_payouts for insert to authenticated
  with check (
    crew_member_id = auth.uid()
    and created_by = auth.uid()
    and payout_type = 'daily_wage'
    and status = 'logged'
    and exists (
      select 1
      from public.project_positions pp
      where pp.project_id = project_payouts.project_id
        and pp.profile_id = auth.uid()
        and pp.status = 'confirmed'
    )
  );

create policy "project payouts payer insert"
  on public.project_payouts for insert to authenticated
  with check (
    recruiter_id = auth.uid()
    and created_by = auth.uid()
    and public.can_access_project_payout(
      project_id,
      array['owner', 'admin', 'recruiter']::public.org_role[]
    )
    and (
      (payout_type = 'post_project' and status = 'pending')
      or (payout_type = 'daily_wage' and status = 'logged')
    )
  );

create policy "project payouts creator delete"
  on public.project_payouts for delete to authenticated
  using (
    created_by = auth.uid()
    and status in ('logged', 'pending')
  );

create function public.transition_payout(
  p_id uuid,
  p_to public.payout_status
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_payout public.project_payouts%rowtype;
begin
  if auth.uid() is null then
    raise exception 'not authenticated';
  end if;

  select *
    into v_payout
    from public.project_payouts
   where id = p_id
   for update;

  if not found then
    raise exception 'payout does not exist';
  end if;

  if auth.uid() = v_payout.crew_member_id then
    raise exception 'crew members cannot transition their own payouts';
  end if;

  if auth.uid() <> v_payout.recruiter_id
     and not public.can_access_project_payout(
       v_payout.project_id,
       array['owner', 'admin', 'recruiter']::public.org_role[]
     )
  then
    raise exception 'not authorized to transition this payout';
  end if;

  if p_to is null
     or not (
       (v_payout.status = 'logged' and p_to = 'approved')
       or (v_payout.status = 'approved' and p_to = 'paid')
       or (v_payout.status = 'pending' and p_to = 'released')
     )
  then
    raise exception 'invalid payout transition: % -> %', v_payout.status, p_to;
  end if;

  if v_payout.status = 'logged' and p_to = 'approved' then
    update public.project_payouts
       set status = p_to,
           approved_by = auth.uid(),
           approved_at = now()
     where id = p_id;
  elsif v_payout.status = 'approved' and p_to = 'paid' then
    update public.project_payouts
       set status = p_to,
           paid_at = now()
     where id = p_id;
  else
    update public.project_payouts
       set status = p_to,
           released_at = now()
     where id = p_id;
  end if;
end;
$$;

revoke all on function public.transition_payout(
  uuid,
  public.payout_status
) from public, anon, authenticated;
grant execute on function public.transition_payout(
  uuid,
  public.payout_status
) to authenticated;

comment on function public.transition_payout(uuid, public.payout_status) is
  'Transitions payout status in the tracking ledger. No funds move through the app; only this function changes an existing payout status.';

create function public.payout_summary(p_project uuid default null)
returns table (
  total_paid numeric,
  pending_release numeric,
  approved_wages numeric,
  unpaid_daily_wages numeric
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    coalesce(
      sum(total_inr) filter (where status in ('paid', 'released')),
      0
    ) as total_paid,
    coalesce(
      sum(total_inr) filter (
        where payout_type = 'post_project' and status = 'pending'
      ),
      0
    ) as pending_release,
    coalesce(
      sum(total_inr) filter (where status = 'approved'),
      0
    ) as approved_wages,
    coalesce(
      sum(total_inr) filter (
        where payout_type = 'daily_wage' and status in ('logged', 'approved')
      ),
      0
    ) as unpaid_daily_wages
  from public.project_payouts
  where p_project is null or project_id = p_project;
$$;

revoke all on function public.payout_summary(uuid) from public, anon, authenticated;
grant execute on function public.payout_summary(uuid) to authenticated;

comment on function public.payout_summary(uuid) is
  'Summarizes visible project payout ledger entries in INR; it does not move funds.';

comment on table public.project_payouts is
  'Tracking ledger only: no funds move through the app. It is unrelated to the credit wallet. Only public.transition_payout() changes an existing payout status.';

comment on column public.project_payouts.status is
  'Existing payout status changes only through public.transition_payout(); this ledger records events and does not move funds.';
