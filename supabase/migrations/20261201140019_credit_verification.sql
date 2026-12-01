-- Reuse credit_status; pending covers unverified and awaiting-review credits.
alter table public.project_credits
  add column if not exists proof_url text;

do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conrelid = 'public.project_credits'::regclass
      and conname = 'project_credits_proof_url_http_check'
  ) then
    alter table public.project_credits
      add constraint project_credits_proof_url_http_check
      check (
        proof_url is null
        or (
          char_length(proof_url) <= 500
          and proof_url ~* '^https?://[^[:space:]/?#]+([/?#][^[:space:]]*)?$'
        )
      );
  end if;
end;
$$;

create or replace function public.reset_credit_verification_on_proof_change()
returns trigger
language plpgsql
security invoker
set search_path = public
as $$
begin
  if tg_op = 'UPDATE'
    and old.status = 'verified'
    and new.proof_url is distinct from old.proof_url
    and coalesce(auth.role(), '') <> 'service_role'
  then
    new.status := 'pending';
    new.verified_by := null;
    new.verified_at := null;
  end if;

  return new;
end;
$$;

revoke execute on function public.reset_credit_verification_on_proof_change()
  from public, anon, authenticated;

do $$
begin
  if not exists (
    select 1
    from pg_trigger
    where tgrelid = 'public.project_credits'::regclass
      and tgname = 'zz_project_credits_proof_url_guard'
      and not tgisinternal
  ) then
    -- Run after trg_guard_credit so its existing verification checks stay authoritative.
    create trigger zz_project_credits_proof_url_guard
      before insert or update on public.project_credits
      for each row execute function public.reset_credit_verification_on_proof_change();
  end if;
end;
$$;
