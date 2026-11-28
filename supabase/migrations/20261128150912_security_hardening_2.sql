-- 1. Recruiter functions work under normal RLS (org members can already read their own
--    jobs and applications), so they don't need elevated rights. Each still checks
--    is_org_member() internally.
alter function public.recruiter_stats(uuid)               security invoker;
alter function public.hiring_pipeline(uuid)               security invoker;
alter function public.match_talent_for_job(uuid, integer) security invoker;

-- 2. Supabase's own RLS helper is an event trigger and should not be callable via the API.
--    Event triggers still fire; EXECUTE is only checked when the trigger is created.
revoke execute on function public.rls_auto_enable() from public, anon, authenticated;