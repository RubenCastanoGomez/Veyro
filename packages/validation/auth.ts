import { z } from "zod";

export const signInSchema = z
  .object({
    email: z.string().email("validation.emailRequired"),
    password: z.string().min(6, "validation.passwordMin"),
    next: z.string().optional()
  })
  .strict();

export const resetPasswordSchema = z
  .object({
    email: z.string().email("validation.emailRequired")
  })
  .strict();

export const passwordSchema = z
  .string()
  .min(8, "validation.passwordMin")
  .regex(/[a-z]/i, "validation.passwordLetter")
  .regex(/[0-9]/, "validation.passwordNumber");

export const registerSchema = z
  .object({
    acceptedPrivacy: z.coerce
      .boolean()
      .refine(Boolean, "validation.privacyRequired"),
    acceptedTerms: z.coerce
      .boolean()
      .refine(Boolean, "validation.termsRequired"),
    email: z.string().trim().email("validation.emailRequired"),
    firstName: z.string().trim().min(1, "validation.firstNameRequired"),
    invitationToken: z
      .string()
      .trim()
      .nullish()
      .transform((value) => (value ? value : null)),
    joinToken: z
      .string()
      .trim()
      .nullish()
      .transform((value) => (value ? value : null)),
    lastName: z.string().trim().min(1, "validation.lastNameRequired"),
    locale: z.enum(["en", "es"]).default("en"),
    password: passwordSchema,
    passwordConfirmation: z.string()
  })
  .strict()
  .refine((value) => value.password === value.passwordConfirmation, {
    message: "validation.passwordConfirmation",
    path: ["passwordConfirmation"]
  });

export const updatePasswordSchema = z
  .object({
    password: passwordSchema,
    passwordConfirmation: z.string()
  })
  .strict()
  .refine((value) => value.password === value.passwordConfirmation, {
    message: "validation.passwordConfirmation",
    path: ["passwordConfirmation"]
  });

export type SignInInput = z.infer<typeof signInSchema>;
export type ResetPasswordInput = z.infer<typeof resetPasswordSchema>;
export type RegisterInput = z.infer<typeof registerSchema>;
export type UpdatePasswordInput = z.infer<typeof updatePasswordSchema>;
