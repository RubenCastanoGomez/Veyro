import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("registration and invitations", () => {
  it("stores invitation and join tokens only as hashes", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260702110000_auth_invitations_access_links.sql"
    );
    const tokens = readProjectFile("src/lib/security/tokens.ts");

    expect(migration).toContain("event_invitations");
    expect(migration).toContain("event_access_links");
    expect(migration).toContain("token_hash text not null unique");
    expect(migration).toContain("event_invitations_pending_unique_idx");
    expect(migration).not.toContain(" token text");
    expect(tokens).toContain("randomBytes(32)");
    expect(tokens).toContain('createHash("sha256")');
  });

  it("provides public register, callback, invite and join routes", () => {
    const callback = readProjectFile("app/auth/callback/route.ts");

    expect(readProjectFile("app/(public)/register/page.tsx")).toContain(
      "RegisterForm"
    );
    expect(callback).toContain("safeRedirectPath");
    expect(callback).toContain("exchangeCodeForSession");
    expect(callback).toContain("verifyOtp");
    expect(callback).toContain("token_hash");
    expect(readProjectFile("app/(public)/invite/[token]/page.tsx")).toContain(
      "acceptInvitationAction"
    );
    expect(readProjectFile("app/(public)/join/[token]/page.tsx")).toContain(
      "joinEventAsClientAction"
    );
  });

  it("keeps driver creation behind event-scoped invitations", () => {
    const form = readProjectFile(
      "src/features/operations/components/driver-form.tsx"
    );
    const actions = readProjectFile("src/features/invitations/actions.ts");

    expect(form).toContain("createDriverInvitationAction");
    expect(form).toContain('type="email"');
    expect(form).not.toContain("userId");
    expect(actions).toContain("ensureCoordinator(parsed.data.eventId)");
    expect(actions).toContain("findAuthUserByEmail");
    expect(actions).toContain("buildInvitationUrl(token)");
  });

  it("resends and revokes invitations by rotating token hashes", () => {
    const actions = readProjectFile("src/features/invitations/actions.ts");

    expect(actions).toContain("resendInvitationAction");
    expect(actions).toContain("invitationExpiresAt()");
    expect(actions).toContain("token_hash: hashToken(token)");
    expect(actions).toContain("revokeInvitationStateAction");
    expect(actions).toContain("token_hash: hashToken(generateSecureToken())");
    expect(actions).toContain('.in("status", ["pending", "expired"])');
  });

  it("supports explicit client access links without letting the role change", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260702110000_auth_invitations_access_links.sql"
    );
    const actions = readProjectFile("src/features/invitations/actions.ts");

    expect(migration).toContain(
      "role public.app_role not null default 'client'"
    );
    expect(migration).toContain("check (role = 'client')");
    expect(actions).toContain("joinEventAsClientAction");
    expect(actions).toContain("activateClientMembershipFromAccessLink");
    expect(actions).toContain('"client"');
  });

  it("hardens RLS and avoids exposing token hashes to the coordinator UI", () => {
    const migration = readProjectFile(
      "supabase/migrations/20260702130000_auth_phase_hardening.sql"
    );
    const queries = readProjectFile("src/features/operations/queries.ts");

    expect(migration).toContain("role = 'driver'");
    expect(migration).toContain("revoke select(token_hash)");
    expect(queries).toContain("email_delivery_status");
    expect(queries).not.toContain(
      '.from("event_invitations")\n        .select("*")'
    );
    expect(queries).not.toContain("token_hash");
  });
});
