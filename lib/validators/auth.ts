import { z } from "zod";
import { indianMobileSchema } from "./common";

const identifierSchema = z.union([z.email(), indianMobileSchema]);

export const loginSchema = z.object({
  identifier: identifierSchema,
  password: z.string().min(8),
});
export const otpSendSchema = z.object({ phone: indianMobileSchema });
export const otpVerifySchema = z.object({
  phone: indianMobileSchema,
  token: z.string().regex(/^\d{6}$/),
});
export const signupSchema = z.object({
  fullName: z.string().min(2).max(80),
  identifier: identifierSchema,
  password: z.string().min(8),
});
export const forgotPasswordSchema = z.object({ identifier: identifierSchema });

export type LoginInput = z.infer<typeof loginSchema>;
export type OtpSendInput = z.infer<typeof otpSendSchema>;
export type OtpVerifyInput = z.infer<typeof otpVerifySchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
