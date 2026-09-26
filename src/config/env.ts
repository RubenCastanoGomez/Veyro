import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_APP_URL: z.string().url().default("http://localhost:3000"),
  NEXT_PUBLIC_GOOGLE_MAPS_API_KEY: z.string().optional(),
  NEXT_PUBLIC_MAP_TILE_PROVIDER: z.string().default("open"),
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1)
});

const serverEnvSchema = publicEnvSchema.extend({
  APP_BASE_URL: z.string().url().optional(),
  CRON_SECRET: z.string().min(16).optional(),
  CLIENT_NEARBY_DRIVER_RADIUS_KM: z.coerce
    .number()
    .positive()
    .max(50)
    .default(0.05),
  CLIENT_ACCESS_LINK_MAX_USES: z.coerce.number().int().positive().default(250),
  CLIENT_ACCESS_LINK_TTL_DAYS: z.coerce.number().int().positive().default(7),
  EMAIL_FROM: z.string().optional(),
  EMAIL_FROM_ADDRESS: z.string().email().optional().or(z.literal("")),
  EMAIL_FROM_NAME: z.string().optional(),
  EMAIL_PROVIDER: z
    .enum(["disabled", "gmail", "none", "resend"])
    .default("none"),
  EMAIL_REPLY_TO: z.string().optional(),
  GEOCODING_API_KEY: z.string().optional(),
  GEOCODING_CONTACT_EMAIL: z.string().email().optional().or(z.literal("")),
  GEOCODING_NOMINATIM_URL: z.string().url().optional().or(z.literal("")),
  GEOCODING_PROVIDER: z
    .enum(["disabled", "google", "nominatim", "none", "photon"])
    .default("none"),
  GEOCODING_USER_AGENT: z.string().trim().min(3).default("Veyro/0.1"),
  GMAIL_SMTP_APP_PASSWORD: z.string().optional(),
  GMAIL_SMTP_USER: z.string().email().optional().or(z.literal("")),
  MOBILE_LATEST_VERSION_ANDROID: z.string().optional().or(z.literal("")),
  MOBILE_LATEST_VERSION_IOS: z.string().optional().or(z.literal("")),
  MOBILE_MINIMUM_VERSION_ANDROID: z.string().optional().or(z.literal("")),
  MOBILE_MINIMUM_VERSION_IOS: z.string().optional().or(z.literal("")),
  RESEND_API_KEY: z.string().optional(),
  ROUTING_AVERAGE_SPEED_KMH: z.coerce.number().positive().default(35),
  ROUTING_FALLBACK_PROVIDER: z.enum(["haversine", "none"]).default("none"),
  ROUTING_PROVIDER: z.enum(["haversine", "tomtom"]).default("tomtom"),
  TOMTOM_ROUTING_API_KEY: z.string().optional(),
  TOMTOM_ROUTING_API_URL: z.string().url().optional().or(z.literal("")),
  ROUTING_URBAN_FACTOR: z.coerce.number().min(1).default(1.25),
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1).optional()
});

function formatEnvError(error: z.ZodError): string {
  return error.issues
    .map((issue) => `${issue.path.join(".")}: ${issue.message}`)
    .join("; ");
}

export function getPublicEnv() {
  const parsed = publicEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY:
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    NEXT_PUBLIC_MAP_TILE_PROVIDER: process.env.NEXT_PUBLIC_MAP_TILE_PROVIDER,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid public environment: ${formatEnvError(parsed.error)}`
    );
  }

  return parsed.data;
}

export function getServerEnv() {
  const parsed = serverEnvSchema.safeParse({
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    NEXT_PUBLIC_GOOGLE_MAPS_API_KEY:
      process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY,
    NEXT_PUBLIC_MAP_TILE_PROVIDER: process.env.NEXT_PUBLIC_MAP_TILE_PROVIDER,
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    APP_BASE_URL: process.env.APP_BASE_URL,
    CRON_SECRET: process.env.CRON_SECRET,
    CLIENT_NEARBY_DRIVER_RADIUS_KM: process.env.CLIENT_NEARBY_DRIVER_RADIUS_KM,
    CLIENT_ACCESS_LINK_MAX_USES: process.env.CLIENT_ACCESS_LINK_MAX_USES,
    CLIENT_ACCESS_LINK_TTL_DAYS: process.env.CLIENT_ACCESS_LINK_TTL_DAYS,
    EMAIL_FROM: process.env.EMAIL_FROM,
    EMAIL_FROM_ADDRESS: process.env.EMAIL_FROM_ADDRESS,
    EMAIL_FROM_NAME: process.env.EMAIL_FROM_NAME,
    EMAIL_PROVIDER: process.env.EMAIL_PROVIDER,
    EMAIL_REPLY_TO: process.env.EMAIL_REPLY_TO,
    GEOCODING_API_KEY: process.env.GEOCODING_API_KEY,
    GEOCODING_CONTACT_EMAIL: process.env.GEOCODING_CONTACT_EMAIL,
    GEOCODING_NOMINATIM_URL: process.env.GEOCODING_NOMINATIM_URL,
    GEOCODING_PROVIDER: process.env.GEOCODING_PROVIDER,
    GEOCODING_USER_AGENT: process.env.GEOCODING_USER_AGENT,
    GMAIL_SMTP_APP_PASSWORD: process.env.GMAIL_SMTP_APP_PASSWORD,
    GMAIL_SMTP_USER: process.env.GMAIL_SMTP_USER,
    MOBILE_LATEST_VERSION_ANDROID: process.env.MOBILE_LATEST_VERSION_ANDROID,
    MOBILE_LATEST_VERSION_IOS: process.env.MOBILE_LATEST_VERSION_IOS,
    MOBILE_MINIMUM_VERSION_ANDROID: process.env.MOBILE_MINIMUM_VERSION_ANDROID,
    MOBILE_MINIMUM_VERSION_IOS: process.env.MOBILE_MINIMUM_VERSION_IOS,
    RESEND_API_KEY: process.env.RESEND_API_KEY,
    ROUTING_AVERAGE_SPEED_KMH: process.env.ROUTING_AVERAGE_SPEED_KMH,
    ROUTING_FALLBACK_PROVIDER: process.env.ROUTING_FALLBACK_PROVIDER,
    ROUTING_PROVIDER: process.env.ROUTING_PROVIDER,
    TOMTOM_ROUTING_API_KEY: process.env.TOMTOM_ROUTING_API_KEY,
    TOMTOM_ROUTING_API_URL: process.env.TOMTOM_ROUTING_API_URL,
    ROUTING_URBAN_FACTOR: process.env.ROUTING_URBAN_FACTOR,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY
  });

  if (!parsed.success) {
    throw new Error(
      `Invalid server environment: ${formatEnvError(parsed.error)}`
    );
  }

  return parsed.data;
}

export function getAppBaseUrl() {
  const env = getServerEnv();

  return env.APP_BASE_URL ?? env.NEXT_PUBLIC_APP_URL;
}
