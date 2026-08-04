import { z } from "zod";

export const mobileUserProfileSchema = z
  .object({
    avatarUrl: z.string().url().nullable(),
    fullName: z.string().nullable(),
    id: z.string().uuid(),
    preferredLanguage: z.enum(["en", "es"]).nullable()
  })
  .strict();

export const mobileEventMembershipSchema = z
  .object({
    endsAt: z.string().datetime({ offset: true }).nullable(),
    eventId: z.string().uuid(),
    eventName: z.string().min(1),
    eventStatus: z.enum(["draft", "active", "completed", "archived"]),
    membershipId: z.string().uuid(),
    organizationId: z.string().uuid(),
    organizationName: z.string().min(1).nullable(),
    role: z.enum(["client", "driver", "coordinator"]),
    startsAt: z.string().datetime({ offset: true }).nullable(),
    status: z.literal("active"),
    timezone: z.string().min(1)
  })
  .strict();

export const mobileBootstrapRequestSchema = z.object({}).strict();

export const mobileBootstrapResponseSchema = z
  .object({
    memberships: z.array(mobileEventMembershipSchema),
    minimumSupportedVersion: z
      .object({
        android: z.string().nullable().optional(),
        ios: z.string().nullable().optional()
      })
      .strict()
      .optional(),
    user: mobileUserProfileSchema
  })
  .strict();

export type MobileUserProfile = z.infer<typeof mobileUserProfileSchema>;
export type MobileEventMembership = z.infer<typeof mobileEventMembershipSchema>;
export type MobileBootstrapRequest = z.infer<
  typeof mobileBootstrapRequestSchema
>;
export type MobileBootstrapResponse = z.infer<
  typeof mobileBootstrapResponseSchema
>;
