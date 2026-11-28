import type { Db, Row } from "./types";

export async function getMyProfile(db: Db): Promise<Row<"profiles"> | null> {
  const { data, error } = await db
    .from("profiles")
    .select("*")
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
