import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const migration = readFileSync(
  join(
    process.cwd(),
    "supabase/migrations/20260916155837_release_idle_driver_after_transfer_terminal.sql"
  ),
  "utf8"
);

describe("transfer terminal driver cleanup", () => {
  it("releases a reserved on-shift driver when no other active transfer remains", () => {
    expect(migration).toContain("after update of status on public.transfers");
    expect(migration).toContain("driver.status = 'reserved'");
    expect(migration).toContain("shift.status = 'active'");
    expect(migration).toContain("other_transfer.id <> new.id");
    expect(migration).toContain("'cancelled'");
    expect(migration).toContain("'completed'");
  });

  it("keeps the driver reserved while another operational transfer exists", () => {
    expect(migration).toContain("and not exists (");
    expect(migration).toContain("'driver_en_route'");
    expect(migration).toContain("'passenger_on_board'");
    expect(migration).toContain("'in_progress'");
  });

  it("does not expose the trigger function to app roles", () => {
    expect(migration).toContain("security definer");
    expect(migration).toContain("set search_path = ''");
    expect(migration).toContain("from public, anon, authenticated");
  });
});
