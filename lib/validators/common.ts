import { z } from "zod";

export const uuidSchema = z.uuid("Enter a valid UUID");
export const cursorQuerySchema = z.object({
  cursor: z.iso.datetime({ offset: true }).optional(),
  limit: z.coerce.number().int().min(1).max(50).default(20), // app-level limit
});
export const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).default(1), // app-level limit
  pageSize: z.coerce.number().int().min(1).max(50).default(24), // app-level limit
});
export const usernameSchema = z.string().regex(/^[a-z0-9_.]{3,30}$/, "Enter a valid username");
export const SUPPORTED_LANGUAGES = ["hi", "en", "mr", "ta", "te", "ml", "kn", "bn"] as const;
export const languageCodeSchema = z.enum(SUPPORTED_LANGUAGES);
export const indianMobileSchema = z
  .string()
  .transform((value) => value.replace(/[\s()-]/g, ""))
  .pipe(
    z.string().refine(
      (value) => /^[6-9]\d{9}$/.test(value) || /^\+91[6-9]\d{9}$/.test(value),
      "Enter a valid Indian mobile number",
    ),
  )
  .transform((value) => value.startsWith("+91") ? value : `+91${value}`);
export const paiseSchema = z.number().int().nonnegative();

export type CursorQuery = z.infer<typeof cursorQuerySchema>;
export type PageQuery = z.infer<typeof pageQuerySchema>;
