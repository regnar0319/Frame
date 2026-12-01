create type public.org_verification_status as enum (
  'pending',
  'verified',
  'rejected'
);

create type public.org_registration_type as enum (
  'gst',
  'cin',
  'other'
);

create table public.organization_verifications (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  company_name text not null
    check (char_length(company_name) between 2 and 200),
  registration_type public.org_registration_type not null,
  registration_id text not null
    check (char_length(registration_id) between 5 and 40),
  website_url text not null
    check (website_url ~ '^https?://'),
  showreel_url text
    check (showreel_url is null or showreel_url ~ '^https?://'),
  status public.org_verification_status not null default 'pending',
  rejection_reason text,
  submitted_by uuid not null references public.profiles(id),
  reviewed_by uuid references public.profiles(id),
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index organization_verifications_one_pending_per_org_idx
  on public.organization_verifications (organization_id)
  where status = 'pending';

create trigger trg_organization_verifications_upd
  before update on public.organization_verifications
  for each row execute function public.set_updated_at();

alter table public.organization_verifications enable row level security;

create policy "organization verifications read"
  on public.organization_verifications for select to authenticated
  using (public.is_org_member(organization_id));

create policy "organization verifications insert"
  on public.organization_verifications for insert to authenticated
  with check (
    public.is_org_member(
      organization_id,
      array['owner', 'admin']::public.org_role[]
    )
    and submitted_by = auth.uid()
    and status = 'pending'
  );

comment on table public.organization_verifications is
  'Organization verification is a trust signal; it is unrelated to credits and does not affect ranking.';

create table public.platform_admins (
  profile_id uuid primary key references public.profiles(id) on delete cascade,
  created_at timestamptz not null default now()
);

alter table public.platform_admins enable row level security;

revoke all on table public.platform_admins from anon, authenticated;

comment on table public.platform_admins is
  'Rows are inserted manually by a database owner (for example, the demo admin via the SQL editor), never by the app.';

create function public.is_platform_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.platform_admins
    where profile_id = auth.uid()
  );
$$;

revoke all on function public.is_platform_admin() from public;
grant execute on function public.is_platform_admin() to authenticated;

create policy "platform admins read all organization verifications"
  on public.organization_verifications for select to authenticated
  using (public.is_platform_admin());

create function public.review_organization_verification(
  p_request uuid,
  p_status public.org_verification_status,
  p_reason text default null
)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_organization_id uuid;
begin
  if not public.is_platform_admin() then
    raise exception 'not authorized to review organization verification';
  end if;

  if p_status is null or p_status not in ('verified', 'rejected') then
    raise exception 'status must be verified or rejected';
  end if;

  select organization_id
    into v_organization_id
    from public.organization_verifications
   where id = p_request
     and status = 'pending'
   for update;

  if not found then
    raise exception 'verification request does not exist or is not pending';
  end if;

  update public.organization_verifications
     set status = p_status,
         reviewed_by = auth.uid(),
         reviewed_at = now(),
         rejection_reason = p_reason
   where id = p_request;

  update public.organizations
     set is_verified = (p_status = 'verified')
   where id = v_organization_id;
end;
$$;

revoke all on function public.review_organization_verification(
  uuid,
  public.org_verification_status,
  text
) from public;
grant execute on function public.review_organization_verification(
  uuid,
  public.org_verification_status,
  text
) to authenticated;

comment on function public.review_organization_verification(
  uuid,
  public.org_verification_status,
  text
) is 'Reviews organization verification as a trust signal, with no connection to credits.';
