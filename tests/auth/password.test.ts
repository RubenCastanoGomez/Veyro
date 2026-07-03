import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("password recovery", () => {
  it("uses a generic forgot-password response to avoid account enumeration", () => {
    const actions = readProjectFile("src/features/auth/actions.ts");

    expect(actions).toContain("resetPasswordForEmail(normalizedEmail");
    expect(actions).toContain("auth.resetSent");
    expect(actions).not.toContain("auth.resetFailed");
  });

  it("requires a recovery session before updating the password", () => {
    const actions = readProjectFile("src/features/auth/actions.ts");
    const resetPage = readProjectFile("app/(public)/reset-password/page.tsx");

    expect(actions).toContain("supabase.auth.getUser()");
    expect(actions).toContain("auth.sessionMissing");
    expect(actions).toContain("supabase.auth.updateUser");
    expect(actions).toContain("supabase.auth.signOut()");
    expect(actions).toContain('redirect("/login?status=password_updated")');
    expect(resetPage).toContain('export const dynamic = "force-dynamic"');
    expect(resetPage).toContain("auth.sessionMissing");
  });
});
