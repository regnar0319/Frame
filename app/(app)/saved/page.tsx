import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Sparkles } from "lucide-react";
import { Button } from "@/components/ui/button";
import { formatPay } from "@/components/features/JobDetail";
import { createClient } from "@/lib/supabase/server";
import { SavedRolesList, type SavedRoleItem } from "./saved-roles-list";

export const metadata: Metadata = { title: "Saved roles" };

const REQUIRED_CREDITS = 5;

export default async function SavedPage() {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const [
    profileRes,
    creditsRes,
    deptRes,
    swipesRes,
    bookmarksRes,
    appsRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("full_name, avatar_url, availability, available_from, years_experience, is_verified")
      .eq("id", user.id)
      .maybeSingle(),
    supabase
      .from("project_credits")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", user.id)
      .eq("status", "verified"),
    supabase
      .from("profile_departments")
      .select("department_id")
      .eq("profile_id", user.id),
    supabase
      .from("swipes")
      .select("target_id, direction")
      .eq("swiper_id", user.id)
      .eq("target_type", "job"),
    supabase
      .from("bookmarks")
      .select("target_id")
      .eq("user_id", user.id)
      .eq("target_type", "job"),
    supabase
      .from("job_applications")
      .select("job_id, status")
      .eq("applicant_id", user.id),
  ]);

  const appliedIds = new Set<string>();
  for (const app of appsRes.data ?? []) {
    if (app.status !== "withdrawn") {
      appliedIds.add(app.job_id);
    }
  }

  const swipeDirByJob = new Map<string, string>();
  for (const s of swipesRes.data ?? []) {
    swipeDirByJob.set(s.target_id, s.direction);
  }

  const savedJobIdSet = new Set<string>();
  for (const s of swipesRes.data ?? []) {
    if (s.direction === "up" && !appliedIds.has(s.target_id)) {
      savedJobIdSet.add(s.target_id);
    }
  }
  for (const b of bookmarksRes.data ?? []) {
    const dir = swipeDirByJob.get(b.target_id);
    if (dir === undefined && !appliedIds.has(b.target_id)) {
      savedJobIdSet.add(b.target_id);
    }
  }

  const savedJobIds = Array.from(savedJobIdSet);
  const verifiedCredits = creditsRes.count ?? 0;
  const userDeptIds = new Set(
    (deptRes.data ?? []).map((d) => d.department_id),
  );
  const profile = profileRes.data;

  let savedRoles: SavedRoleItem[] = [];
  if (savedJobIds.length > 0) {
    const { data: jobRows } = await supabase
      .from("jobs")
      .select(
        "id, title, city, work_mode, compensation, pay_min, pay_max, pay_unit, engagement, department_id, start_date, min_experience_years, organizations!jobs_organization_id_fkey(name, slug, is_verified), departments!jobs_department_id_fkey(name)",
      )
      .eq("status", "open")
      .in("id", savedJobIds)
      .order("created_at", { ascending: false });

    savedRoles = (jobRows ?? []).map((job) => {
      const org = Array.isArray(job.organizations)
        ? job.organizations[0]
        : job.organizations;
      const dept = Array.isArray(job.departments)
        ? job.departments[0]
        : job.departments;

      const workLabel =
        job.work_mode === "on_set"
          ? "On set"
          : job.work_mode === "hybrid"
            ? "Hybrid"
            : job.work_mode === "remote"
              ? "Remote"
              : null;
      const locationLabel =
        [job.city, workLabel].filter(Boolean).join(" · ") || "India";

      let score = 65;
      if (job.department_id !== null && userDeptIds.has(job.department_id)) {
        score += 12;
      }
      if (profile?.availability === "available") {
        score += 8;
      }
      if (verifiedCredits >= 1) score += 5;
      if (verifiedCredits >= REQUIRED_CREDITS) score += 8;
      if (
        job.min_experience_years !== null &&
        profile?.years_experience !== null &&
        profile?.years_experience !== undefined &&
        profile.years_experience >= job.min_experience_years
      ) {
        score += 5;
      }
      if (profile?.is_verified) score += 3;

      const isInternship = job.engagement === "internship";
      const isCreditLocked =
        !isInternship &&
        (job.engagement === "full_time" || job.compensation === "paid") &&
        verifiedCredits < REQUIRED_CREDITS;

      return {
        id: job.id,
        title: job.title,
        organizationName: org?.name ?? "Production House",
        organizationSlug: org?.slug ?? null,
        organizationVerified: Boolean(org?.is_verified),
        departmentName: dept?.name ?? null,
        locationLabel,
        payLabel: formatPay(job),
        matchScore: Math.min(98, Math.round(score)),
        isLocked: isCreditLocked,
        lockMessage: isCreditLocked
          ? `${verifiedCredits}/${REQUIRED_CREDITS} short films completed to unlock full-time jobs`
          : null,
      };
    });
  }

  return (
    <main className="mx-auto w-full max-w-5xl space-y-6">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-h1 font-semibold tracking-tight text-ink">
            Saved roles
          </h1>
          <p className="text-body text-muted">
            Opportunities you saved while swiping. Apply when you&apos;re ready
            or remove roles that no longer fit.
          </p>
        </div>

        <Button
          asChild
          className="rounded-control bg-accent text-accent-foreground hover:bg-accent/90 focus-visible:ring-accent"
        >
          <Link href="/opportunities?tab=saved&view=swipe">
            <Sparkles className="mr-1.5 size-4" aria-hidden="true" />
            Open in Swipe mode
          </Link>
        </Button>
      </header>

      <SavedRolesList
        initialRoles={savedRoles}
        viewerName={profile?.full_name ?? "You"}
        viewerAvatarUrl={profile?.avatar_url ?? null}
      />
    </main>
  );
}
