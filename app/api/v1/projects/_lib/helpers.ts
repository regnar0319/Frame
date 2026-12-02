import { z } from "zod";
import type { Database } from "@/types/database";

export const uuidSchema = z
  .string()
  .regex(
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i,
    "Invalid UUID format",
  );

export const projectTypeEnum = z.enum([
  "feature",
  "short",
  "documentary",
  "series",
  "web_series",
  "ad",
  "music_video",
  "other",
]);

export const projectStatusEnum = z.enum([
  "development",
  "recruiting",
  "in_production",
  "post_production",
  "released",
]);

export const compTypeEnum = z.enum(["paid", "stipend", "deferred", "unpaid"]);

export const positionStatusEnum = z.enum(["open", "invited", "confirmed"]);

export const commitmentEnum = z.enum([
  "fair_pay",
  "safe_sets",
  "inclusive_crews",
  "credit_for_all",
]);

export const applicationStatusEnum = z.enum([
  "submitted",
  "reviewing",
  "shortlisted",
  "interviewing",
  "offered",
  "rejected",
  "withdrawn",
]);

export function formatLocation(
  city: string | null | undefined,
  state: string | null | undefined,
): string {
  return [city, state].filter(Boolean).join(", ");
}

export type DbProject = Database["public"]["Tables"]["projects"]["Row"];
export type DbPosition = Database["public"]["Tables"]["project_positions"]["Row"];
export type DbApplication = Database["public"]["Tables"]["position_applications"]["Row"];
export type DbCredit = Database["public"]["Tables"]["project_credits"]["Row"];
export type DbProfile = Database["public"]["Tables"]["profiles"]["Row"];
export type DbDepartment = Database["public"]["Tables"]["departments"]["Row"];

export interface ProjectListItem {
  id: string;
  cover: string | null;
  title: string;
  type: Database["public"]["Enums"]["project_type"] | null;
  summary: string | null;
  city: string | null;
  state: string | null;
  location: string;
  compensation: Database["public"]["Enums"]["comp_type"] | null;
  startDate: string | null;
  status: Database["public"]["Enums"]["project_status"] | null;
  commitments: string[];
  owner: {
    id: string;
    name: string;
    username: string;
    avatarUrl?: string | null;
  };
  openPositionsCount: number;
}
