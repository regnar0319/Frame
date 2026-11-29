import { NextResponse } from "next/server";
import { getProfileByUsername } from "@/lib/queries";
import { createClient } from "@/lib/supabase/server";
import { usernameSchema } from "@/lib/validators/common";

function success<T>(data: T, status = 200) {
  return NextResponse.json({ data, error: null }, { status });
}

function failure(status: number, message: string) {
  return NextResponse.json({ data: null, error: { message } }, { status });
}

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ username: string }> },
) {
  const { username: rawUsername } = await params;
  const parsedUsername = usernameSchema.safeParse(rawUsername.toLowerCase());
  if (!parsedUsername.success) {
    return failure(400, "Invalid username");
  }

  const db = await createClient();
  let profile;
  try {
    profile = await getProfileByUsername(db, parsedUsername.data);
  } catch {
    return failure(500, "Could not load profile");
  }

  if (!profile) {
    return failure(404, "Profile not found");
  }

  // Deliberate allow-list of fields safe for public profile responses.
  return success({
    id: profile.id,
    username: profile.username,
    full_name: profile.full_name,
    headline: profile.headline,
    primary_role: profile.primary_role,
    bio: profile.bio,
    city: profile.city,
    state: profile.state,
    country: profile.country,
    languages: profile.languages,
    years_experience: profile.years_experience,
    availability: profile.availability,
    available_from: profile.available_from,
    avatar_url: profile.avatar_url,
    cover_url: profile.cover_url,
    is_verified: profile.is_verified,
    project_credits_count: profile.project_credits_count,
    connections_count: profile.connections_count,
    collaborators_count: profile.collaborators_count,
  });
}
