import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "@/lib/validators/onboarding";

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: message }, { status });
}

function databaseFailure(error: { code: string }, fallback: string) {
  if (error.code === "42501") {
    return failure(403, "You do not have permission to update onboarding");
  }
  if (error.code === "23505") {
    return failure(409, "That onboarding selection already exists");
  }
  if (["23503", "23514", "22P02"].includes(error.code)) {
    return failure(400, "Invalid onboarding selection");
  }
  return failure(500, fallback);
}

export async function PUT(request: Request) {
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

    let body: unknown;
    try {
      body = await request.json();
    } catch {
      return NextResponse.json(
        { data: null, error: "Invalid request body" },
        { status: 400 },
      );
    }

    const validation = onboardingSchema.safeParse(body);
    if (!validation.success) {
      return failure(
        400,
        validation.error.issues[0]?.message ?? "Invalid request body",
      );
    }

    const { data: profile, error: profileLookupError } = await supabase
      .from("profiles")
      .select("id")
      .eq("id", user.id)
      .maybeSingle();
    if (profileLookupError) {
      return databaseFailure(profileLookupError, "Could not load profile");
    }
    if (!profile) {
      return failure(404, "Profile not found");
    }

    const { error: deleteError } = await supabase
      .from("profile_departments")
      .delete()
      .eq("profile_id", user.id);
    if (deleteError) {
      return databaseFailure(deleteError, "Could not update departments");
    }

    const rows = validation.data.departmentIds.map((departmentId) => ({
      profile_id: user.id,
      department_id: departmentId,
      is_primary: departmentId === validation.data.primaryDepartmentId,
    }));
    const { error: insertError } = await supabase
      .from("profile_departments")
      .insert(rows);
    if (insertError) {
      return databaseFailure(insertError, "Could not update departments");
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        intents: validation.data.intents,
        onboarding_completed: true,
      })
      .eq("id", user.id);
    if (profileError) {
      return databaseFailure(profileError, "Could not save onboarding");
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return failure(500, "Something went wrong");
  }
}
