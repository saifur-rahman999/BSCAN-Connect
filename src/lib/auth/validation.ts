import { z } from "zod";

import {
  DISPLAY_NAME_MAX_LENGTH,
  DISPLAY_NAME_MIN_LENGTH,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from "@/lib/auth/constants";
import { normalizeEmail } from "@/lib/auth/email";

const normalizedEmailSchema = z
  .string()
  .trim()
  .transform(normalizeEmail)
  .pipe(z.email("Enter a valid email address."));

export const registrationRequestSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(
        DISPLAY_NAME_MIN_LENGTH,
        `Display name must be at least ${DISPLAY_NAME_MIN_LENGTH} characters.`,
      )
      .max(
        DISPLAY_NAME_MAX_LENGTH,
        `Display name must be at most ${DISPLAY_NAME_MAX_LENGTH} characters.`,
      ),
    email: normalizedEmailSchema,
    password: z
      .string()
      .min(
        PASSWORD_MIN_LENGTH,
        `Password must be at least ${PASSWORD_MIN_LENGTH} characters.`,
      )
      .max(
        PASSWORD_MAX_LENGTH,
        `Password must be at most ${PASSWORD_MAX_LENGTH} characters.`,
      ),
    passwordConfirmation: z.string(),
    privacyNoticeAcknowledged: z.literal(true, {
      error: "You must acknowledge the privacy notice.",
    }),
  })
  .refine((value) => value.password === value.passwordConfirmation, {
    path: ["passwordConfirmation"],
    message: "Passwords must match.",
  });

export const signInRequestSchema = z.object({
  email: normalizedEmailSchema,
  password: z.string().min(1).max(PASSWORD_MAX_LENGTH),
});

export type RegistrationRequest = z.infer<typeof registrationRequestSchema>;
