import { z } from "zod";
import { availabilityStatusSchema } from "./enums";
import { languageCodeSchema } from "./common";

export const updateProfileSchema = z.object({
  fullName: z.string().min(1).max(80).optional(),
  headline: z.string().max(120).optional(),
  primaryRole: z.string().max(60).optional(),
  bio: z.string().max(2000).optional(),
  city: z.string().optional(),
  state: z.string().optional(),
  languages: z.array(languageCodeSchema).optional(),
  uiLanguage: languageCodeSchema.optional(),
  yearsExperience: z.number().int().min(0).max(70).optional(),
  availability: availabilityStatusSchema.optional(),
  availableFrom: z.iso.date().optional(),
}).refine(
  (value) =>
    value.availability !== "available_from" ||
    value.availableFrom !== undefined,
  "Available from date is required",
);

export type UpdateProfileInput = z.infer<typeof updateProfileSchema>;
