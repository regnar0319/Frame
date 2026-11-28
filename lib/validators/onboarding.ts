import { z } from "zod";

export const onboardingSchema = z.object({
  departmentIds: z.array(z.number().int().min(1).max(15)).min(1).refine(
    (ids) => new Set(ids).size === ids.length,
    "Department IDs must be unique",
  ),
  primaryDepartmentId: z.number().int().min(1).max(15),
  intents: z.array(z.enum(["showcase", "discover", "hire"])).min(1),
}).refine(
  (value) => value.departmentIds.includes(value.primaryDepartmentId),
  "Primary department must be included in department IDs",
);

export type OnboardingInput = z.infer<typeof onboardingSchema>;
