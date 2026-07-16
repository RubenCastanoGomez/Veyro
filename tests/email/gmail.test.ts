import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  buildClientAccessEmail,
  buildDriverReadyEmail,
  buildDriverInvitationEmail,
  buildTransferRejectionEmail,
  getEmailSenderIdentity,
  renderVeyroEmailLayout
} from "@/features/email/service";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

function restoreEnvValue(key: string, value: string | undefined) {
  if (value === undefined) {
    delete process.env[key];
  } else {
    process.env[key] = value;
  }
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

  it("centralizes sender identity for Veyro-owned email", () => {
    const previousFrom = process.env.EMAIL_FROM;
    const previousFromName = process.env.EMAIL_FROM_NAME;
    const previousFromAddress = process.env.EMAIL_FROM_ADDRESS;
    const previousReplyTo = process.env.EMAIL_REPLY_TO;
    const previousSupabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const previousSupabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    process.env.NEXT_PUBLIC_SUPABASE_URL = "https://example.supabase.co";
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY = "anon";
    process.env.EMAIL_FROM = "";
    process.env.EMAIL_FROM_NAME = "Veyro";
    process.env.EMAIL_FROM_ADDRESS = "noreply@veyro.com";
    process.env.EMAIL_REPLY_TO = "support@veyro.com";

    expect(getEmailSenderIdentity()).toEqual({
      from: '"Veyro" <noreply@veyro.com>',
      replyTo: "support@veyro.com"
    });

    restoreEnvValue("EMAIL_FROM", previousFrom);
    restoreEnvValue("EMAIL_FROM_NAME", previousFromName);
    restoreEnvValue("EMAIL_FROM_ADDRESS", previousFromAddress);
    restoreEnvValue("EMAIL_REPLY_TO", previousReplyTo);
    restoreEnvValue("NEXT_PUBLIC_SUPABASE_URL", previousSupabaseUrl);
    restoreEnvValue("NEXT_PUBLIC_SUPABASE_ANON_KEY", previousSupabaseAnonKey);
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

  it("uses the shared Veyro email layout for operational email", () => {
    const html = renderVeyroEmailLayout({
      body: "Body",
      buttonLabel: "Open",
      footer: "Footer",
      title: "Title",
      url: "https://app.veyro.com"
    });

    expect(html).toContain("Veyro");
    expect(html).toContain("https://app.veyro.com");
    expect(html).not.toContain("Supabase");
  });

  it("renders an English transfer rejection without internal metadata", () => {
    const email = buildTransferRejectionEmail({
      clientName: "Client",
      destinationName: "Venue",
      eventName: "Mallorca ATP",
      locale: "en",
      note: "No safe vehicle is available.",
      originName: "Hotel",
      pickupAt: "2027-06-18T10:00:00.000Z",
      reason: "No available driver",
      transferUrl: "https://app.veyro.com/client/transfers/demo"
    });

    expect(email.subject).toBe("Your transfer request could not be accepted");
    expect(email.text).toContain("No available driver");
    expect(email.html).toContain("Mallorca ATP");
    expect(email.html).not.toContain("assignment_metadata");
    expect(email.html).not.toContain("Supabase");
  });

  it("renders and escapes the Spanish transfer rejection", () => {
    const email = buildTransferRejectionEmail({
      clientName: "Cliente <script>alert(1)</script>",
      destinationName: "Recinto",
      eventName: "Evento",
      locale: "es",
      note: "Contacta con coordinación.",
      originName: "Hotel",
      pickupAt: "2027-06-18T10:00:00.000Z",
      reason: "No hay conductor disponible",
      transferUrl: "https://app.veyro.com/client/transfers/demo"
    });

    expect(email.subject).toBe(
      "Tu solicitud de transfer no ha podido ser aceptada"
    );
    expect(email.text).toContain("No hay conductor disponible");
    expect(email.html).toContain("&lt;script&gt;");
    expect(email.html).not.toContain("<script>");
  });

  it("renders localized driver-ready notifications without internal metadata", () => {
    const english = buildDriverReadyEmail({
      clientName: "Client",
      locale: "en",
      pickupAt: "2027-06-18T10:00:00.000Z",
      pickupName: "Hotel entrance",
      transferUrl: "https://app.veyro.com/client/transfers/demo"
    });
    const spanish = buildDriverReadyEmail({
      clientName: "Cliente",
      locale: "es",
      pickupAt: "2027-06-18T10:00:00.000Z",
      pickupName: "Entrada del hotel",
      transferUrl: "https://app.veyro.com/client/transfers/demo"
    });

    expect(english.subject).toBe("Your driver is ready for pickup");
    expect(english.text).toContain("Hotel entrance");
    expect(spanish.subject).toBe("Tu conductor ya está listo para recogerte");
    expect(spanish.html).toContain("Entrada del hotel");
    for (const email of [english, spanish]) {
      expect(email.html).not.toContain("assignment_metadata");
      expect(email.html).not.toContain("TomTom");
      expect(email.html).not.toContain("Supabase");
    }
  });
});
