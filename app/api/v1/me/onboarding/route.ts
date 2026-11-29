import { NextResponse } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { onboardingSchema } from "@/lib/validators/onboarding";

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
      return NextResponse.json(
        {
          data: null,
          error:
            validation.error.issues[0]?.message ?? "Invalid request body",
        },
        { status: 400 },
      );
    }

    const { error: deleteError } = await supabase
      .from("profile_departments")
      .delete()
      .eq("profile_id", user.id);
    if (deleteError) {
      throw new Error(deleteError.message);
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
      throw new Error(insertError.message);
    }

    const { error: profileError } = await supabase
      .from("profiles")
      .update({
        intents: validation.data.intents,
        onboarding_completed: true,
      })
      .eq("id", user.id);
    if (profileError) {
      throw new Error(profileError.message);
    }

    return NextResponse.json({ data: { ok: true }, error: null });
  } catch {
    return NextResponse.json(
      { data: null, error: "Something went wrong" },
      { status: 500 },
    );
  }
}
