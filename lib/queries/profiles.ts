import type { Db, Row } from "./types";
import { getCurrentUser } from "./auth";

export async function getMyProfile(db: Db): Promise<Row<"profiles"> | null> {
  const user = await getCurrentUser(db);
  if (!user) {
    return null;
  }

  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("id", user.id)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data;
}

export async function getProfileByUsername(
  db: Db,
  username: string,
): Promise<Row<"profiles"> | null> {
  const { data, error } = await db
    .from("profiles")
    .select("*")
    .eq("username", username)
    .maybeSingle();
  if (error) {
    throw new Error(error.message);
  }
  return data;
}
