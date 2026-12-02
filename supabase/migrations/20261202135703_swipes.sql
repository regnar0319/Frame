create table if not exists public.swipes (
  id uuid primary key default gen_random_uuid(),
  swiper_id uuid not null references public.profiles(id) on delete cascade,
  target_type text not null check (target_type in ('job', 'talent')),
  target_id uuid not null,
  job_id uuid references public.jobs(id) on delete cascade,
  direction text not null check (direction in ('left', 'up', 'right')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create unique index if not exists swipes_swiper_target_job_uidx
  on public.swipes (
    swiper_id,
    target_type,
    target_id,
    (coalesce(job_id, '00000000-0000-0000-0000-000000000000'::uuid))
  );

create index if not exists swipes_swiper_direction_idx
  on public.swipes (swiper_id, direction);

create index if not exists swipes_target_type_target_id_idx
  on public.swipes (target_type, target_id);

alter table public.swipes enable row level security;

do $$
begin
  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'swipes'
      and policyname = 'swipes_select_own'
  ) then
    create policy swipes_select_own
      on public.swipes for select
      using (auth.uid() = swiper_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'swipes'
      and policyname = 'swipes_insert_own'
  ) then
    create policy swipes_insert_own
      on public.swipes for insert
      with check (auth.uid() = swiper_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'swipes'
      and policyname = 'swipes_update_own'
  ) then
    create policy swipes_update_own
      on public.swipes for update
      using (auth.uid() = swiper_id)
      with check (auth.uid() = swiper_id);
  end if;

  if not exists (
    select 1
    from pg_policies
    where schemaname = 'public'
      and tablename = 'swipes'
      and policyname = 'swipes_delete_own'
  ) then
    create policy swipes_delete_own
      on public.swipes for delete
      using (auth.uid() = swiper_id);
  end if;
end;
$$;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.swipes'::regclass
      and tgname = 'trg_swipes_upd'
      and not tgisinternal
  ) then
    create trigger trg_swipes_upd
      before update on public.swipes
      for each row execute function public.set_updated_at();
  end if;
end;
$$;
