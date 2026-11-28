import type { Db, Row } from "./types";

export async function listDepartments(
  db: Db,
): Promise<Row<"departments">[]> {
  const { data, error } = await db
    .from("departments")
    .select("*")
    .order("id");
  if (error) {
    throw new Error(error.message);
  }
  return data ?? [];
}
