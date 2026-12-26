import { z } from "zod";

export const loginSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(6, "Password must be at least 6 characters."),
});

export const signupSchema = z.object({
  displayName: z
    .string()
    .trim()
    .min(2, "Name must be at least 2 characters.")
    .max(60, "Name is too long."),
  email: z.string().trim().email("Enter a valid email address."),
  password: z.string().min(8, "Password must be at least 8 characters."),
  consent: z.boolean().refine((val) => val === true, {
    message: "Please confirm you agree to the Privacy Policy and Terms.",
  }),
});

export const forgotPasswordSchema = z.object({
  email: z.string().trim().email("Enter a valid email address."),
});

export const quickCaptureSchema = z.object({
  title: z
    .string()
    .trim()
    .min(1, "Write something before saving.")
    .max(200, "Title must be 200 characters or fewer."),
  description: z.string().trim().max(2000).optional(),
});

export type LoginInput = z.infer<typeof loginSchema>;
export type SignupInput = z.infer<typeof signupSchema>;
export type ForgotPasswordInput = z.infer<typeof forgotPasswordSchema>;
export type QuickCaptureInput = z.infer<typeof quickCaptureSchema>;
