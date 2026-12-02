import { NextResponse } from "next/server";
import { z } from "zod";
import { createClient } from "@/lib/supabase/server";

const pageSchema = z
  .string()
  .regex(/^[1-9]\d*$/)
  .transform(Number)
  .pipe(z.number().int().max(5000));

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

    const rawPage = new URL(request.url).searchParams.get("page") ?? "1";
    const parsedPage = pageSchema.safeParse(rawPage);
    if (!parsedPage.success) {
      return NextResponse.json(
        {
          data: null,
          error: parsedPage.error.issues[0]?.message ?? "Invalid page",
        },
        { status: 400 },
      );
    }

    const page = parsedPage.data;
    const { data, error, count } = await supabase
      .from("job_applications")
      .select(
        "*, jobs(*, organizations(name, is_verified), departments(name))",
        { count: "exact" },
      )
      .eq("applicant_id", user.id)
      .neq("status", "withdrawn")
      .order("created_at", { ascending: false, nullsFirst: false })
      .range((page - 1) * 20, page * 20 - 1);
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
