import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildClientAccessEmail,
  buildDriverInvitationEmail
} from "@/features/email/service";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("gmail email provider", () => {
  it("keeps Gmail SMTP behind the email service adapter", () => {
    const service = readProjectFile("src/features/email/service.ts");
    const actions = readProjectFile("src/features/invitations/actions.ts");
    const env = readProjectFile("src/config/env.ts");

    expect(service).toContain('from "nodemailer"');
    expect(service).toContain('const gmailHost = "smtp.gmail.com"');
    expect(service).toContain("const gmailPort = 465");
    expect(service).toContain("const gmailSecure = true");
    expect(service).toContain('env.EMAIL_PROVIDER === "gmail"');
    expect(actions).not.toContain("nodemailer");
    expect(actions).not.toContain("smtp.gmail.com");
    expect(env).toContain('"gmail"');
    expect(env).toContain("GMAIL_SMTP_APP_PASSWORD");
  });

  it("provides verify and test scripts without public Gmail variables", () => {
    const packageJson = readProjectFile("package.json");
    const envExample = readProjectFile(".env.example");
    const verifyScript = readProjectFile("scripts/email-verify.mjs");
    const testScript = readProjectFile("scripts/email-test.mjs");

    expect(packageJson).toContain('"email:verify"');
    expect(packageJson).toContain('"email:test"');
    expect(envExample).toContain("EMAIL_PROVIDER=none");
    expect(envExample).toContain("GMAIL_SMTP_USER=");
    expect(envExample).toContain("GMAIL_SMTP_APP_PASSWORD=");
    expect(envExample).not.toContain("NEXT_PUBLIC_GMAIL");
    expect(verifyScript).not.toContain("GMAIL_SMTP_APP_PASSWORD)");
    expect(testScript).toContain("Refusing to send test email in production");
  });

  it("renders localized driver invitation email with text and html", () => {
    const email = buildDriverInvitationEmail({
      acceptUrl: "http://localhost:3000/invite/demo-token",
      eventName: "Mallorca ATP\nBCC: bad@example.com",
      expiresAt: "2027-06-18T10:00:00.000Z",
      invitedName: "Driver",
      inviterName: "Coordinator",
      locale: "en",
      organizationName: "Veyro"
    });

    expect(email.subject).toBe(
      "Invitation to drive at Mallorca ATP BCC: bad@example.com"
    );
    expect(email.text).toContain("Accept invitation");
    expect(email.html).toContain("Veyro");
    expect(email.html).toContain("http://localhost:3000/invite/demo-token");
  });

  it("renders localized client access email and forces client copy", () => {
    const email = buildClientAccessEmail({
      accessUrl: "http://localhost:3000/join/demo-token",
      eventName: "Mallorca ATP",
      locale: "es",
      organizationName: "Veyro"
    });

    expect(email.subject).toBe("Acceso a Mallorca ATP");
    expect(email.text).toContain("cliente");
    expect(email.text).toContain("http://localhost:3000/join/demo-token");
    expect(email.html).toContain("Abrir evento");
  });
});
