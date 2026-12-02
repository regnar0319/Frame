import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const cities = [
  "Mumbai",
  "Delhi",
  "Bengaluru",
  "Hyderabad",
  "Chennai",
  "Kochi",
  "Pune",
  "Kolkata",
] as const;
const workModes = ["on_set", "hybrid", "remote"] as const;
const compensations = ["paid", "stipend", "deferred", "unpaid"] as const;
const payUnits = ["project", "day", "month", "hour"] as const;
const sorts = ["recent", "pay"] as const;
const engagementTypes = [
  "contract",
  "full_time",
  "freelance",
  "internship",
] as const;
const jobStatuses = ["draft", "open"] as const;
const languageCodes = ["hi", "en", "mr", "ta", "te", "ml", "kn", "bn"] as const;

function todayInKolkata() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Kolkata",
    year: "numeric",
  }).formatToParts(new Date());
  const year = parts.find((part) => part.type === "year")?.value;
  const month = parts.find((part) => part.type === "month")?.value;
  const day = parts.find((part) => part.type === "day")?.value;
  return `${year}-${month}-${day}`;
}

function isValidIsoDate(value: string) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00.000Z`);
  return (
    Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
  );
}

const createJobSchema = z
  .object({
    organizationId: z.string().uuid(),
    title: z.string().trim().min(3).max(120),
    tagline: z.string().trim().max(140).optional(),
    departmentId: z.number().int().positive(),
    workMode: z.enum(workModes),
    city: z.string().trim().optional(),
    state: z.string().trim().optional(),
    engagement: z.enum(engagementTypes),
    compensation: z.enum(compensations),
    payMin: z.number().finite().positive().optional(),
    payMax: z.number().finite().positive().optional(),
    payUnit: z.enum(payUnits).optional(),
    durationText: z.string().trim().optional(),
    startDate: z
      .string()
      .refine(isValidIsoDate, "Enter a valid ISO date.")
      .optional(),
    minExperienceYears: z.number().int().min(0).max(50).optional(),
    languages: z.array(z.enum(languageCodes)).max(8).optional(),
    description: z.string().trim().min(20).max(4000),
    requirements: z
      .array(z.string().trim().max(200))
      .max(10)
      .optional(),
    status: z.enum(jobStatuses),
  })
  .superRefine((values, context) => {
    if (values.workMode !== "remote" && !values.city) {
      context.addIssue({
        code: "custom",
        path: ["city"],
        message: "City is required unless the role is remote.",
      });
    }

    if (values.compensation !== "unpaid") {
      if (values.payMin === undefined) {
        context.addIssue({
          code: "custom",
          path: ["payMin"],
          message: "Pay minimum is required.",
        });
      }
      if (values.payMax === undefined) {
        context.addIssue({
          code: "custom",
          path: ["payMax"],
          message: "Pay maximum is required.",
        });
      }
      if (values.payUnit === undefined) {
        context.addIssue({
          code: "custom",
          path: ["payUnit"],
          message: "Pay unit is required.",
        });
      }
      if (
        values.payMin !== undefined &&
        values.payMax !== undefined &&
        values.payMin > values.payMax
      ) {
        context.addIssue({
          code: "custom",
          path: ["payMax"],
          message: "Pay maximum must be at least the minimum.",
        });
      }
    }

    if (
      values.startDate &&
      isValidIsoDate(values.startDate) &&
      values.startDate < todayInKolkata()
    ) {
      context.addIssue({
        code: "custom",
        path: ["startDate"],
        message: "Start date cannot be in the past.",
      });
    }
  });

const querySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  department: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(15))
    .optional(),
  city: z.enum(cities).optional(),
  workMode: z.enum(workModes).optional(),
  compensation: z.enum(compensations).optional(),
  minPay: z
    .string()
    .regex(/^\d+(?:\.\d{1,2})?$/)
    .transform(Number)
    .pipe(z.number().finite().min(0))
    .optional(),
  payUnit: z.enum(payUnits).optional(),
  sort: z.enum(sorts).optional(),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional(),
});

const jobSelect =
  "*, organization:organizations!jobs_organization_id_fkey(name,is_verified), department:departments!jobs_department_id_fkey(name), project:projects!jobs_project_id_fkey(title,type)";

export async function GET(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { data: null, error: "Unauthorized" },
        { status: 401 },
      );
    }

    const params = new URL(request.url).searchParams;
    const rawParams = {
      q: params.get("q") ?? undefined,
      department: params.get("department") ?? undefined,
      city: params.get("city") ?? undefined,
      workMode: params.get("workMode") ?? undefined,
      compensation: params.get("compensation") ?? undefined,
      minPay: params.get("minPay") ?? undefined,
      payUnit: params.get("payUnit") ?? undefined,
      sort: params.get("sort") ?? undefined,
      page: params.get("page") ?? undefined,
    };
    const validation = querySchema.safeParse(rawParams);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid query",
        },
        { status: 400 },
      );
    }

    const filters = validation.data;
    const page = filters.page ?? 1;
    let jobsQuery = supabase
      .from("jobs")
      .select(jobSelect, { count: "exact" })
      .eq("status", "open");

    if (filters.q) {
      jobsQuery = jobsQuery.ilike("title", `%${filters.q}%`);
    }
    if (filters.department !== undefined) {
      jobsQuery = jobsQuery.eq("department_id", filters.department);
    }
    if (filters.city) jobsQuery = jobsQuery.eq("city", filters.city);
    if (filters.workMode) {
      jobsQuery = jobsQuery.eq("work_mode", filters.workMode);
    }
    if (filters.compensation) {
      jobsQuery = jobsQuery.eq("compensation", filters.compensation);
    }
    if (filters.minPay !== undefined) {
      jobsQuery = jobsQuery.gte("pay_min", filters.minPay);
    }
    if (filters.payUnit) {
      jobsQuery = jobsQuery.eq("pay_unit", filters.payUnit);
    }

    if (filters.sort === "pay") {
      jobsQuery = jobsQuery
        .order("pay_max", { ascending: false, nullsFirst: false })
        .order("created_at", { ascending: false });
    } else {
      jobsQuery = jobsQuery.order("created_at", { ascending: false });
    }

    const { data, error, count } = await jobsQuery.range(
      (page - 1) * 20,
      page * 20 - 1,
    );
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json({
      data: data ?? [],
      error: null,
      totalCount: count ?? 0,
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const supabase = await createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      return NextResponse.json(
        { data: null, error: "Unauthorized" },
        { status: 401 },
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid JSON body" },
        { status: 400 },
      );
    }

    const validation = createJobSchema.safeParse(rawBody);
    if (!validation.success) {
      return NextResponse.json(
        {
          data: null,
          error: validation.error.issues[0]?.message ?? "Invalid request",
        },
        { status: 400 },
      );
    }

    const body = validation.data;
    const { data: isMember, error: membershipError } = await supabase.rpc(
      "is_org_member",
      {
        p_org: body.organizationId,
        p_roles: ["owner", "admin", "recruiter"],
      },
    );
    if (membershipError) {
      throw new Error(membershipError.message);
    }
    if (!isMember) {
      return NextResponse.json(
        { data: null, error: "Forbidden" },
        { status: 403 },
      );
    }

    const isUnpaid = body.compensation === "unpaid";
    const { data, error } = await supabase
      .from("jobs")
      .insert({
        organization_id: body.organizationId,
        posted_by: user.id,
        title: body.title,
        tagline: body.tagline || null,
        department_id: body.departmentId,
        work_mode: body.workMode,
        city: body.city || null,
        state: body.state || null,
        engagement: body.engagement,
        compensation: body.compensation,
        pay_min: isUnpaid ? null : body.payMin ?? null,
        pay_max: isUnpaid ? null : body.payMax ?? null,
        pay_unit: isUnpaid ? null : body.payUnit ?? null,
        duration_text: body.durationText || null,
        start_date: body.startDate ?? null,
        min_experience_years: body.minExperienceYears ?? null,
        languages: body.languages ?? [],
        description: body.description,
        requirements:
          body.requirements?.filter((requirement) => requirement.length > 0) ??
          [],
        status: body.status,
        currency: "INR",
      })
      .select("id")
      .single();
    if (error) {
      throw new Error(error.message);
    }

    return NextResponse.json(
      { data: { id: data.id }, error: null },
      { status: 201 },
    );
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
