-- =====================================================================
-- Organization / Production House Reviews & Ratings
-- =====================================================================

create table if not exists public.org_reviews (
  id uuid primary key default gen_random_uuid(),
  organization_id uuid not null references public.organizations(id) on delete cascade,
  reviewer_id uuid not null references public.profiles(id) on delete cascade,
  communication_rating smallint not null check (communication_rating between 1 and 5),
  payment_rating smallint not null check (payment_rating between 1 and 5),
  environment_rating smallint not null check (environment_rating between 1 and 5),
  comment text check (comment is null or char_length(comment) <= 2000),
  created_at timestamptz not null default now(),
  constraint org_reviews_org_reviewer_unique unique (organization_id, reviewer_id)
);

create index if not exists idx_org_reviews_organization_id
  on public.org_reviews (organization_id);

create index if not exists idx_org_reviews_reviewer_id
  on public.org_reviews (reviewer_id);

alter table public.org_reviews enable row level security;

create policy "org_reviews read"
  on public.org_reviews for select
  using (true);

create policy "org_reviews insert"
  on public.org_reviews for insert
  to authenticated
  with check (auth.uid() = reviewer_id);

create policy "org_reviews update"
  on public.org_reviews for update
  to authenticated
  using (auth.uid() = reviewer_id)
  with check (auth.uid() = reviewer_id);

create policy "org_reviews delete"
  on public.org_reviews for delete
  to authenticated
  using (auth.uid() = reviewer_id);
