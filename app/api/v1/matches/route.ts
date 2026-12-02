import { NextResponse } from "next/server";
import { z } from "zod";
import { getCurrentUser, type Row } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";

const REQUIRED_CREDITS = 5;
const PAGE_SIZE = 500;
const ID_BATCH_SIZE = 100;

type JobMatchRow = Pick<
  Row<"jobs">,
  | "id"
  | "title"
  | "organization_id"
  | "department_id"
  | "pay_min"
  | "pay_max"
  | "pay_unit"
  | "engagement"
  | "compensation"
  | "start_date"
  | "min_experience_years"
  | "created_at"
>;

type AvailabilityProfile = Pick<
  Row<"profiles">,
  "availability" | "available_from"
>;

type ProfileMatchRow = Pick<
  Row<"profiles">,
  | "id"
  | "username"
  | "full_name"
  | "headline"
  | "primary_role"
  | "city"
  | "years_experience"
  | "availability"
  | "available_from"
  | "is_verified"
  | "avatar_url"
  | "created_at"
>;

type MatchBucket = "discover" | "saved" | "shortlisted" | "rejected";
type TalentMatchBucket = Exclude<MatchBucket, "rejected">;

type MatchFacts = {
  departmentMatch: boolean;
  availabilityCompatible: boolean;
  availabilityReason: boolean;
  verifiedCreditsCount: number;
  experienceMeetsMinimum: boolean;
  isVerified: boolean;
};

function success<T>(data: T) {
  return NextResponse.json({ data, error: null });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

function chunks<T>(values: T[], size: number): T[][] {
  const result: T[][] = [];
  for (let index = 0; index < values.length; index += size) {
    result.push(values.slice(index, index + size));
  }
  return result;
}

function isAvailabilityCompatible(
  profile: AvailabilityProfile,
  jobStartDate: string | null,
) {
  if (profile.availability === "available") {
    return true;
  }
  return (
    profile.availability === "available_from" &&
    profile.available_from !== null &&
    (jobStartDate === null || profile.available_from <= jobStartDate)
  );
}

function shouldIncludeAvailabilityReason(
  profile: AvailabilityProfile,
  jobStartDate: string | null,
) {
  if (profile.availability === "available") {
    return jobStartDate === null;
  }
  return (
    profile.availability === "available_from" &&
    profile.available_from !== null &&
    jobStartDate !== null &&
    jobStartDate >= profile.available_from
  );
}

function getMatchScore(facts: MatchFacts) {
  let score = 65;
  if (facts.departmentMatch) score += 12;
  if (facts.availabilityCompatible) score += 8;
  if (facts.verifiedCreditsCount >= 1) score += 5;
  if (facts.verifiedCreditsCount >= REQUIRED_CREDITS) score += 8;
  if (facts.experienceMeetsMinimum) score += 5;
  if (facts.isVerified) score += 3;
  return Math.min(98, Math.round(score));
}

function getWhyYouMatch(facts: MatchFacts) {
  const reasons: string[] = [];
  if (facts.departmentMatch) reasons.push("Your verified skills align");
  if (facts.availabilityReason) {
    reasons.push("Available for the shoot dates");
  }
  if (facts.verifiedCreditsCount >= 1) {
    reasons.push("Relevant project credits");
  }
  return reasons;
}

function compareCreatedAtDescending(
  left: string | null,
  right: string | null,
) {
  if (left === right) return 0;
  if (left === null) return 1;
  if (right === null) return -1;
  return left < right ? 1 : -1;
}

async function getTalentMatches(
  db: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  limit: number,
  bucket: TalentMatchBucket,
) {
  const { data: profile, error: profileError } = await db
    .from("profiles")
    .select("id, availability, available_from, years_experience, is_verified")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) {
    return failure(500, "Could not load matches");
  }
  if (!profile) {
    return failure(404, "Profile not found");
  }

  const { data: userDepartments, error: departmentsError } = await db
    .from("profile_departments")
    .select("department_id")
    .eq("profile_id", userId);
  if (departmentsError) {
    return failure(500, "Could not load matches");
  }
  const userDepartmentIds = new Set(
    (userDepartments ?? []).map((department) => department.department_id),
  );

  let verifiedCreditsCount = 0;
  try {
    const { count, error } = await db
      .from("project_credits")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", userId)
      .eq("status", "verified");
    if (!error) {
      verifiedCreditsCount = count ?? 0;
    }
  } catch {
    verifiedCreditsCount = 0;
  }

  const jobs: JobMatchRow[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("jobs")
      .select(
        "id, title, organization_id, department_id, pay_min, pay_max, pay_unit, engagement, compensation, start_date, min_experience_years, created_at",
      )
      .eq("status", "open")
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return failure(500, "Could not load matches");
    }
    const page = data ?? [];
    jobs.push(...page);
    if (page.length < PAGE_SIZE) break;
  }

  const swipeDirectionByJobId = new Map<string, string>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("swipes")
      .select("target_id, direction")
      .eq("swiper_id", userId)
      .eq("target_type", "job")
      .in("direction", ["left", "up", "right"])
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return failure(500, "Could not load matches");
    }
    const page = data ?? [];
    for (const swipe of page) {
      swipeDirectionByJobId.set(swipe.target_id, swipe.direction);
    }
    if (page.length < PAGE_SIZE) break;
  }

  const applicationStatusByJobId = new Map<string, string | null>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("job_applications")
      .select("job_id, status")
      .eq("applicant_id", userId)
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return failure(500, "Could not load matches");
    }
    const page = data ?? [];
    for (const app of page) {
      if (app.status !== "withdrawn") {
        applicationStatusByJobId.set(app.job_id, app.status);
      }
    }
    if (page.length < PAGE_SIZE) break;
  }

  const bookmarkedJobIds = new Set<string>();
  if (bucket === "saved") {
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await db
        .from("bookmarks")
        .select("target_id")
        .eq("user_id", userId)
        .eq("target_type", "job")
        .order("target_id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        return failure(500, "Could not load matches");
      }
      const page = data ?? [];
      for (const b of page) {
        bookmarkedJobIds.add(b.target_id);
      }
      if (page.length < PAGE_SIZE) break;
    }
  }

  const organizationIds = [...new Set(jobs.map((job) => job.organization_id))];
  const organizationNames = new Map<string, string>();
  const verifiedOrganizations = new Map<string, boolean>();
  for (const batch of chunks(organizationIds, ID_BATCH_SIZE)) {
    const { data, error } = await db
      .from("organizations")
      .select("id, name, is_verified")
      .in("id", batch);
    if (error) {
      return failure(500, "Could not load matches");
    }
    for (const organization of data ?? []) {
      organizationNames.set(organization.id, organization.name);
      verifiedOrganizations.set(
        organization.id,
        organization.is_verified === true,
      );
    }
  }

  const departmentIds = [
    ...new Set(
      jobs.flatMap((job) =>
        job.department_id === null ? [] : [job.department_id],
      ),
    ),
  ];
  const departmentNames = new Map<number, string>();
  if (departmentIds.length > 0) {
    const { data, error } = await db
      .from("departments")
      .select("id, name")
      .in("id", departmentIds);
    if (error) {
      return failure(500, "Could not load matches");
    }
    for (const department of data ?? []) {
      departmentNames.set(department.id, department.name);
    }
  }

  const rankedCards = jobs
    .filter((job) => {
      const dir = swipeDirectionByJobId.get(job.id);
      const hasApp = applicationStatusByJobId.has(job.id);
      if (bucket === "saved") {
        return (
          dir === "up" ||
          (bookmarkedJobIds.has(job.id) && dir === undefined && !hasApp)
        );
      }
      if (bucket === "shortlisted") {
        return dir === "right" || hasApp;
      }
      return dir === undefined && !hasApp;
    })
    .map((job) => {
      const departmentMatch =
        job.department_id !== null &&
        userDepartmentIds.has(job.department_id);
      const availabilityCompatible = isAvailabilityCompatible(
        profile,
        job.start_date,
      );
      const experienceMeetsMinimum =
        job.min_experience_years !== null &&
        profile.years_experience !== null &&
        profile.years_experience >= job.min_experience_years;
      const facts: MatchFacts = {
        departmentMatch,
        availabilityCompatible,
        availabilityReason: shouldIncludeAvailabilityReason(
          profile,
          job.start_date,
        ),
        verifiedCreditsCount,
        experienceMeetsMinimum,
        isVerified: profile.is_verified === true,
      };
      const isInternship = job.engagement === "internship";

      return {
        createdAt: job.created_at,
        card: {
          id: job.id,
          title: job.title,
          organizationName: organizationNames.get(job.organization_id) ?? null,
          verifiedProductionHouse:
            verifiedOrganizations.get(job.organization_id) ?? false,
          department:
            job.department_id === null
              ? null
              : (departmentNames.get(job.department_id) ?? null),
          payRange: { min: job.pay_min, max: job.pay_max },
          payUnit: job.pay_unit,
          employmentType: job.engagement,
          isInternship,
          isLocked:
            !isInternship &&
            (job.engagement === "full_time" || job.compensation === "paid"),
          eligibility: {
            isEligible: verifiedCreditsCount >= REQUIRED_CREDITS,
            currentCredits: verifiedCreditsCount,
            requiredCredits: REQUIRED_CREDITS,
          },
          matchScore: getMatchScore(facts),
          whyYouMatch: getWhyYouMatch(facts),
          applicationStatus: applicationStatusByJobId.get(job.id) ?? null,
        },
      };
    })
    .sort(
      (left, right) =>
        right.card.matchScore - left.card.matchScore ||
        compareCreatedAtDescending(left.createdAt, right.createdAt),
    );
  const totalCount = rankedCards.length;
  const cards = rankedCards.slice(0, limit).map(({ card }) => card);

  return success({
    role: "talent" as const,
    cards,
    totalCount,
    nextCursor: null,
  });
}

async function getRecruiterMatches(
  db: Awaited<ReturnType<typeof createClient>>,
  userId: string,
  jobId: string,
  limit: number,
  bucket: MatchBucket,
) {
  const { data: job, error: jobError } = await db
    .from("jobs")
    .select("id, organization_id, department_id, start_date, min_experience_years")
    .eq("id", jobId)
    .maybeSingle();
  if (jobError) {
    return failure(500, "Could not load matches");
  }
  if (!job) {
    return failure(404, "Job not found");
  }

  const { data: membership, error: membershipError } = await db
    .from("organization_members")
    .select("role")
    .eq("organization_id", job.organization_id)
    .eq("profile_id", userId)
    .maybeSingle();
  if (membershipError) {
    return failure(500, "Could not load matches");
  }
  if (
    !membership ||
    (membership.role !== "owner" &&
      membership.role !== "admin" &&
      membership.role !== "recruiter")
  ) {
    return failure(403, "Not allowed to view matches for this job");
  }

  const { data: organization, error: organizationError } = await db
    .from("organizations")
    .select("is_verified")
    .eq("id", job.organization_id)
    .maybeSingle();
  if (organizationError) {
    return failure(500, "Could not load matches");
  }
  const verifiedProductionHouse = organization?.is_verified === true;

  const organizationMemberIds = new Set<string>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("organization_members")
      .select("profile_id")
      .eq("organization_id", job.organization_id)
      .order("profile_id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return failure(500, "Could not load matches");
    }
    const page = data ?? [];
    for (const member of page) {
      organizationMemberIds.add(member.profile_id);
    }
    if (page.length < PAGE_SIZE) break;
  }

  const swipeDirectionByTalentId = new Map<string, string>();
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("swipes")
      .select("target_id, direction")
      .eq("swiper_id", userId)
      .eq("target_type", "talent")
      .eq("job_id", jobId)
      .in("direction", ["left", "up", "right"])
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return failure(500, "Could not load matches");
    }
    const page = data ?? [];
    for (const swipe of page) {
      swipeDirectionByTalentId.set(swipe.target_id, swipe.direction);
    }
    if (page.length < PAGE_SIZE) break;
  }

  const shortlistedTalentIds = new Set<string>();
  if (bucket === "shortlisted") {
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await db
        .from("job_applications")
        .select("applicant_id")
        .eq("job_id", jobId)
        .eq("status", "shortlisted")
        .order("id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        return failure(500, "Could not load matches");
      }
      const page = data ?? [];
      for (const app of page) {
        shortlistedTalentIds.add(app.applicant_id);
      }
      if (page.length < PAGE_SIZE) break;
    }
  }

  const profiles: ProfileMatchRow[] = [];
  for (let offset = 0; ; offset += PAGE_SIZE) {
    const { data, error } = await db
      .from("profiles")
      .select(
        "id, username, full_name, headline, primary_role, city, years_experience, availability, available_from, is_verified, avatar_url, created_at",
      )
      .order("created_at", { ascending: false, nullsFirst: false })
      .order("id", { ascending: true })
      .range(offset, offset + PAGE_SIZE - 1);
    if (error) {
      return failure(500, "Could not load matches");
    }
    const page = data ?? [];
    profiles.push(
      ...page.filter((profile) => {
        if (profile.id === userId || organizationMemberIds.has(profile.id)) {
          return false;
        }
        const dir = swipeDirectionByTalentId.get(profile.id);
        if (bucket === "rejected") {
          return dir === "left";
        }
        if (bucket === "saved") {
          return dir === "up";
        }
        if (bucket === "shortlisted") {
          return dir === "right" || shortlistedTalentIds.has(profile.id);
        }
        return dir === undefined;
      }),
    );
    if (page.length < PAGE_SIZE) break;
  }

  const departmentIdsByProfile = new Map<string, Set<number>>();
  const verifiedCreditsByProfile = new Map<string, number>();
  const profileIds = profiles.map((profile) => profile.id);
  for (const batch of chunks(profileIds, ID_BATCH_SIZE)) {
    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await db
        .from("profile_departments")
        .select("profile_id, department_id")
        .in("profile_id", batch)
        .order("profile_id", { ascending: true })
        .order("department_id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        return failure(500, "Could not load matches");
      }
      const page = data ?? [];
      for (const department of page) {
        const existing = departmentIdsByProfile.get(department.profile_id);
        if (existing) {
          existing.add(department.department_id);
        } else {
          departmentIdsByProfile.set(
            department.profile_id,
            new Set([department.department_id]),
          );
        }
      }
      if (page.length < PAGE_SIZE) break;
    }

    for (let offset = 0; ; offset += PAGE_SIZE) {
      const { data, error } = await db
        .from("project_credits")
        .select("profile_id")
        .in("profile_id", batch)
        .eq("status", "verified")
        .order("id", { ascending: true })
        .range(offset, offset + PAGE_SIZE - 1);
      if (error) {
        return failure(500, "Could not load matches");
      }
      const page = data ?? [];
      for (const credit of page) {
        verifiedCreditsByProfile.set(
          credit.profile_id,
          (verifiedCreditsByProfile.get(credit.profile_id) ?? 0) + 1,
        );
      }
      if (page.length < PAGE_SIZE) break;
    }
  }

  const rankedCards = profiles
    .map((profile) => {
      const departmentMatch =
        job.department_id !== null &&
        (departmentIdsByProfile.get(profile.id)?.has(job.department_id) ??
          false);
      const availabilityCompatible = isAvailabilityCompatible(profile, job.start_date);
      const verifiedCreditsCount =
        verifiedCreditsByProfile.get(profile.id) ?? 0;
      const experienceMeetsMinimum =
        job.min_experience_years !== null &&
        profile.years_experience !== null &&
        profile.years_experience >= job.min_experience_years;
      const facts: MatchFacts = {
        departmentMatch,
        availabilityCompatible,
        availabilityReason: shouldIncludeAvailabilityReason(
          profile,
          job.start_date,
        ),
        verifiedCreditsCount,
        experienceMeetsMinimum,
        isVerified: profile.is_verified === true,
      };

      return {
        createdAt: profile.created_at,
        card: {
          id: profile.id,
          username: profile.username,
          full_name: profile.full_name,
          headline: profile.headline,
          primary_role: profile.primary_role,
          city: profile.city,
          years_experience: profile.years_experience,
          availability: profile.availability,
          verifiedProductionHouse,
          is_verified: profile.is_verified,
          avatar_url: profile.avatar_url,
          verifiedCreditsCount,
          matchScore: getMatchScore(facts),
          whyYouMatch: getWhyYouMatch(facts),
        },
      };
    })
    .sort(
      (left, right) =>
        right.card.matchScore - left.card.matchScore ||
        compareCreatedAtDescending(left.createdAt, right.createdAt),
    );
  const totalCount = rankedCards.length;
  const cards = rankedCards.slice(0, limit).map(({ card }) => card);

  return success({
    role: "recruiter" as const,
    cards,
    totalCount,
    nextCursor: null,
  });
}

export async function GET(request: Request) {
  try {
    const db = await createClient();
    const user = await getCurrentUser(db);
    if (!user) {
      return failure(401, "Not signed in");
    }

    const searchParams = new URL(request.url).searchParams;
    const parsedRole = z.enum(["talent", "recruiter"]).safeParse(
      searchParams.get("role"),
    );
    if (!parsedRole.success) {
      return failure(400, "Invalid role");
    }

    const rawJobId = searchParams.get("jobId");
    let jobId: string | undefined;
    if (rawJobId !== null) {
      const parsedJobId = z.uuid().safeParse(rawJobId);
      if (!parsedJobId.success) {
        return failure(400, "Invalid jobId");
      }
      jobId = parsedJobId.data;
    }
    if (parsedRole.data === "recruiter" && !jobId) {
      return failure(400, "jobId is required for recruiter matches");
    }

    const parsedLimit = z.coerce
      .number()
      .int()
      .min(1)
      .max(50)
      .default(20)
      .safeParse(searchParams.get("limit") ?? undefined);
    if (!parsedLimit.success) {
      return failure(400, "Invalid limit");
    }

    if (parsedRole.data === "talent") {
      const parsedBucket = z
        .enum(["discover", "saved", "shortlisted"])
        .default("discover")
        .safeParse(searchParams.get("bucket") ?? undefined);
      if (!parsedBucket.success) {
        return failure(400, "Invalid bucket");
      }
      return await getTalentMatches(
        db,
        user.id,
        parsedLimit.data,
        parsedBucket.data,
      );
    }
    if (!jobId) {
      return failure(400, "jobId is required for recruiter matches");
    }
    const parsedBucket = z
      .enum(["discover", "saved", "shortlisted", "rejected"])
      .default("discover")
      .safeParse(searchParams.get("bucket") ?? undefined);
    if (!parsedBucket.success) {
      return failure(400, "Invalid bucket");
    }
    return await getRecruiterMatches(
      db,
      user.id,
      jobId,
      parsedLimit.data,
      parsedBucket.data,
    );
  } catch {
    return failure(500, "Could not load matches");
  }
}
