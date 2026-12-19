import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";

const MIGRATIONS_DIR = path.resolve(process.cwd(), "supabase", "migrations");

describe("Phase 2 database migrations", () => {
  it("contains all required migration files", () => {
    const files = fs.readdirSync(MIGRATIONS_DIR).sort();
    expect(files).toEqual([
      "20261219000001_initial_schema.sql",
      "20261219000002_rls_policies.sql",
      "20261219000003_functions_and_seed.sql",
    ]);
  });

  it("defines all core tables and unique constraints", () => {
    const schemaSql = fs.readFileSync(
      path.join(MIGRATIONS_DIR, "20261219000001_initial_schema.sql"),
      "utf8"
    );

    const requiredTables = [
      "profiles",
      "tracked_accounts",
      "telegram_connections",
      "telegram_link_tokens",
      "telegram_processed_updates",
      "notification_preferences",
      "reminder_intervals",
      "notification_jobs",
      "notification_history",
      "admin_audit_logs",
      "system_settings",
    ];

    for (const table of requiredTables) {
      expect(schemaSql).toContain(`CREATE TABLE public.${table}`);
    }

    expect(schemaSql).toContain("uq_reminder_intervals_account_offset");
    expect(schemaSql).toContain("uq_notification_jobs_cycle_event");
  });

  it("enables RLS on every table", () => {
    const rlsSql = fs.readFileSync(
      path.join(MIGRATIONS_DIR, "20261219000002_rls_policies.sql"),
      "utf8"
    );

    const tables = [
      "profiles",
      "tracked_accounts",
      "telegram_connections",
      "telegram_link_tokens",
      "telegram_processed_updates",
      "notification_preferences",
      "reminder_intervals",
      "notification_jobs",
      "notification_history",
      "admin_audit_logs",
      "system_settings",
    ];

    for (const table of tables) {
      expect(rlsSql).toContain(
        `ALTER TABLE public.${table} ENABLE ROW LEVEL SECURITY;`
      );
    }

    expect(rlsSql).toContain("CREATE OR REPLACE FUNCTION public.is_active_admin");
    expect(rlsSql).toContain("CREATE OR REPLACE FUNCTION public.is_active_user");
  });

  it("defines atomic RPCs and default reminder seed", () => {
    const fnSql = fs.readFileSync(
      path.join(MIGRATIONS_DIR, "20261219000003_functions_and_seed.sql"),
      "utf8"
    );

    expect(fnSql).toContain("claim_due_notification_jobs");
    expect(fnSql).toContain("FOR UPDATE SKIP LOCKED");
    expect(fnSql).toContain("restart_tracked_account_timer");
    expect(fnSql).toContain("'default_reminders'");
  });
});
