import type { User } from "@supabase/supabase-js";
import type { Db } from "./types";

export async function getCurrentUser(db: Db): Promise<User | null> {
  const { data, error } = await db.auth.getUser();
  if (error) {
    if (error.name === "AuthSessionMissingError") {
      return null;
    }
    throw new Error(error.message);
  }
  return data.user ?? null;
}
