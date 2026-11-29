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
const languages = ["hi", "en", "mr", "ta", "te", "ml", "kn", "bn"] as const;
const availabilities = ["available", "available_from", "busy"] as const;
const sortOptions = ["recommended", "experience", "recent"] as const;

const querySchema = z.object({
  q: z.string().trim().min(1).max(200).optional(),
  department: z
    .string()
    .regex(/^\d+$/)
    .transform(Number)
    .pipe(z.number().int().min(1).max(15))
    .optional(),
  city: z.enum(cities).optional(),
  minExperience: z.enum(["1", "3", "5", "10"]).transform(Number).optional(),
  languages: z
    .string()
    .transform((value) => value.split(",").map((language) => language.trim()))
    .pipe(z.array(z.enum(languages)).min(1).max(languages.length))
    .optional(),
  availability: z.enum(availabilities).optional(),
  verifiedOnly: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  sort: z.enum(sortOptions).optional(),
  page: z
    .string()
    .regex(/^[1-9]\d*$/)
    .transform(Number)
    .pipe(z.number().int().max(5000))
    .optional(),
});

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
      minExperience: params.get("minExperience") ?? undefined,
      languages: params.get("languages") ?? undefined,
      availability: params.get("availability") ?? undefined,
      verifiedOnly: params.get("verifiedOnly") ?? undefined,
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

    const values = validation.data;
    const page = values.page ?? 1;
    const args = {
      p_limit: 20,
      p_offset: (page - 1) * 20,
      p_sort: values.sort ?? "recommended",
      p_verified_credits_only: values.verifiedOnly ?? false,
      ...(values.q ? { p_q: values.q } : {}),
      ...(values.department !== undefined
        ? { p_department: values.department }
        : {}),
      ...(values.city ? { p_city: values.city } : {}),
      ...(values.minExperience !== undefined
        ? { p_min_experience: values.minExperience }
        : {}),
      ...(values.languages?.length
        ? { p_languages: values.languages }
        : {}),
      ...(values.availability
        ? { p_availability: values.availability }
        : {}),
    };
    const { data, error } = await supabase.rpc(
      "search_professionals",
      args,
    );
    if (error) {
      throw new Error(error.message);
    }

    const rows = data ?? [];
    return NextResponse.json({
      data: rows,
      error: null,
      totalCount: Number(rows[0]?.total_count ?? 0),
    });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
