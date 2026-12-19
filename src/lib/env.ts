import { z } from "zod";

const publicEnvSchema = z.object({
  NEXT_PUBLIC_SUPABASE_URL: z.string().url(),
  NEXT_PUBLIC_SUPABASE_ANON_KEY: z.string().min(1),
  NEXT_PUBLIC_APP_URL: z.string().url().optional(),
});

const supabaseAdminEnvSchema = publicEnvSchema.extend({
  SUPABASE_SERVICE_ROLE_KEY: z.string().min(1),
});

const telegramEnvSchema = z.object({
  TELEGRAM_BOT_TOKEN: z.string().min(1),
  TELEGRAM_BOT_USERNAME: z.string().min(1),
  TELEGRAM_WEBHOOK_SECRET: z.string().min(16),
});

const cronEnvSchema = z.object({
  CRON_SECRET: z.string().min(16),
});

export type PublicEnv = z.infer<typeof publicEnvSchema>;
export type SupabaseAdminEnv = z.infer<typeof supabaseAdminEnvSchema>;
export type TelegramEnv = z.infer<typeof telegramEnvSchema>;
export type CronEnv = z.infer<typeof cronEnvSchema>;

/**
 * Validate and return public environment variables safe for client and server usage.
 */
export function getPublicEnv(): PublicEnv {
  return publicEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
  });
}

/**
 * Validate and return Supabase server admin credentials.
 * Never import or call this function from Client Components.
 */
export function getSupabaseAdminEnv(): SupabaseAdminEnv {
  if (typeof window !== "undefined") {
    throw new Error("getSupabaseAdminEnv() must not be called in browser code.");
  }

  return supabaseAdminEnvSchema.parse({
    NEXT_PUBLIC_SUPABASE_URL: process.env.NEXT_PUBLIC_SUPABASE_URL,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY,
    NEXT_PUBLIC_APP_URL: process.env.NEXT_PUBLIC_APP_URL,
    SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
  });
}

/**
 * Validate and return Telegram Bot server credentials.
 */
export function getTelegramEnv(): TelegramEnv {
  if (typeof window !== "undefined") {
    throw new Error("getTelegramEnv() must not be called in browser code.");
  }

  return telegramEnvSchema.parse({
    TELEGRAM_BOT_TOKEN: process.env.TELEGRAM_BOT_TOKEN,
    TELEGRAM_BOT_USERNAME: process.env.TELEGRAM_BOT_USERNAME,
    TELEGRAM_WEBHOOK_SECRET: process.env.TELEGRAM_WEBHOOK_SECRET,
  });
}

/**
 * Validate and return Cron secret.
 */
export function getCronEnv(): CronEnv {
  if (typeof window !== "undefined") {
    throw new Error("getCronEnv() must not be called in browser code.");
  }

  return cronEnvSchema.parse({
    CRON_SECRET: process.env.CRON_SECRET,
  });
}
