// Eligibility rule: 5 verified project credits unlock full-time and paid jobs;
// internships and non-paid non-full-time jobs remain open.
import { NextResponse } from "next/server";
import {
  getCurrentUser,
  getMyProfile,
  type Row,
  type Update,
} from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { updateProfileSchema } from "@/lib/validators/profile";

const REQUIRED_VERIFIED_CREDITS = 5;

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

function updateFailure(error: { code: string }) {
  if (error.code === "23505") {
    return failure(409, "That username is already taken");
  }
  if (error.code === "42501") {
    return failure(403, "You do not have permission to update this profile");
  }
  if (error.code === "PGRST116") {
    return failure(404, "Profile not found");
  }
  return failure(500, "Could not update profile");
}

export async function GET() {
  const db = await createClient();
  let user;
  try {
    user = await getCurrentUser(db);
  } catch {
    return failure(500, "Could not load profile");
  }

  if (!user) {
    return failure(401, "Not signed in");
  }

  let profile: Row<"profiles"> | null = null;
  try {
    const candidate = await getMyProfile(db);
    if (candidate?.id === user.id) {
      profile = candidate;
    }
  } catch {
    profile = null;
  }

  if (profile === null) {
    try {
      const { data, error } = await db
        .from("profiles")
        .select("*")
        .eq("id", user.id)
        .maybeSingle();

      if (error) {
        return failure(500, "Could not load profile");
      }
      profile = data;
    } catch {
      return failure(500, "Could not load profile");
    }
  }

  if (!profile) {
    return failure(404, "Profile not found");
  }

  let verifiedCredits = 0;
  try {
    const { count, error } = await db
      .from("project_credits")
      .select("*", { count: "exact", head: true })
      .eq("profile_id", user.id)
      .eq("status", "verified");
    if (!error) {
      verifiedCredits = count ?? 0;
    }
  } catch {
    verifiedCredits = 0;
  }

  return success({
    ...profile,
    eligibility: {
      verifiedCredits,
      requiredVerifiedCredits: REQUIRED_VERIFIED_CREDITS,
      fullTimeUnlocked: verifiedCredits >= REQUIRED_VERIFIED_CREDITS,
      remaining: Math.max(0, REQUIRED_VERIFIED_CREDITS - verifiedCredits),
    },
  });
}

export async function PATCH(request: Request) {
  const db = await createClient();
  let user;
  try {
    user = await getCurrentUser(db);
  } catch {
    return failure(500, "Could not update profile");
  }

  if (!user) {
    return failure(401, "Not signed in");
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return failure(400, "Invalid JSON body");
  }

  const result = updateProfileSchema.safeParse(body);
  if (!result.success) {
    return failure(
      400,
      result.error.issues[0]?.message ?? "Invalid profile data",
    );
  }

  if (Object.keys(result.data).length === 0) {
    return failure(400, "Nothing to update");
  }

  const updates: Update<"profiles"> = {};
  // Map only the columns declared by updateProfileSchema.
  if (result.data.fullName !== undefined) {
    updates.full_name = result.data.fullName;
  }
  if (result.data.headline !== undefined) {
    updates.headline = result.data.headline;
  }
  if (result.data.primaryRole !== undefined) {
    updates.primary_role = result.data.primaryRole;
  }
  if (result.data.bio !== undefined) {
    updates.bio = result.data.bio;
  }
  if (result.data.city !== undefined) {
    updates.city = result.data.city;
  }
  if (result.data.state !== undefined) {
    updates.state = result.data.state;
  }
  if (result.data.languages !== undefined) {
    updates.languages = result.data.languages;
  }
  if (result.data.uiLanguage !== undefined) {
    updates.ui_language = result.data.uiLanguage;
  }
  if (result.data.yearsExperience !== undefined) {
    updates.years_experience = result.data.yearsExperience;
  }
  if (result.data.availability !== undefined) {
    updates.availability = result.data.availability;
  }
  if (result.data.availableFrom !== undefined) {
    updates.available_from = result.data.availableFrom;
  }
  if (
    result.data.availability !== undefined &&
    result.data.availability !== "available_from"
  ) {
    updates.available_from = null;
  }

  try {
    const { data, error } = await db
      .from("profiles")
      .update(updates)
      .eq("id", user.id)
      .select()
      .single();

    if (error) {
      return updateFailure(error);
    }

    return success(data);
  } catch {
    return failure(500, "Could not update profile");
  }
}
