import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();
const templateDir = "supabase/email-templates";
const templateFiles = [
  "confirm-signup.en.html",
  "confirm-signup.es.html",
  "reset-password.en.html",
  "reset-password.es.html",
  "magic-link.en.html",
  "magic-link.es.html",
  "change-email.en.html",
  "change-email.es.html",
  "invite-user.en.html",
  "invite-user.es.html",
  "reauthentication.en.html",
  "reauthentication.es.html"
];

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("Supabase Auth email branding", () => {
  it("provides Veyro-branded templates for every auth email type", () => {
    for (const file of templateFiles) {
      const template = readProjectFile(`${templateDir}/${file}`);

      expect(template).toContain("Veyro");
      expect(template).not.toMatch(/Supabase|mail\.app\.supabase\.io/i);
    }
  });

  it("routes Supabase Auth links through the Veyro callback with token hashes", () => {
    const expectedTypes: Record<string, string> = {
      "change-email": "email_change",
      "confirm-signup": "signup",
      "invite-user": "invite",
      "magic-link": "magiclink",
      "reset-password": "recovery"
    };

    for (const [prefix, type] of Object.entries(expectedTypes)) {
      for (const locale of ["en", "es"]) {
        const template = readProjectFile(
          `${templateDir}/${prefix}.${locale}.html`
        );

        expect(template).toContain("{{ .RedirectTo }}");
        expect(template).toContain("{{ .TokenHash }}");
        expect(template).toContain(`type=${type}`);
        expect(template).not.toContain("{{ .ConfirmationURL }}");
      }
    }

    expect(
      readProjectFile(`${templateDir}/reauthentication.en.html`)
    ).toContain("{{ .Token }}");
    expect(
      readProjectFile(`${templateDir}/reauthentication.es.html`)
    ).toContain("{{ .Token }}");
  });

  it("documents Custom SMTP and sender identity for Supabase Auth", () => {
    const setup = readProjectFile("SUPABASE_AUTH_EMAIL_SETUP.md");
    const subjects = readProjectFile(`${templateDir}/SUBJECTS.md`);

    expect(setup).toContain("Custom SMTP");
    expect(setup).toContain("Sender name: Veyro");
    expect(setup).toContain("smtp.gmail.com");
    expect(setup).toContain("Port: 465");
    expect(setup).toContain("Send Email Hook is not necessary yet");
    expect(subjects).toContain("Confirm your Veyro account");
    expect(subjects).toContain("Confirma tu cuenta de Veyro");
  });

  it("does not expose Supabase wording in user-facing app copy", () => {
    const collectValues = (value: unknown): string[] => {
      if (typeof value === "string") {
        return [value];
      }

      if (Array.isArray(value)) {
        return value.flatMap(collectValues);
      }

      if (value && typeof value === "object") {
        return Object.values(value).flatMap(collectValues);
      }

      return [];
    };
    const en = collectValues(JSON.parse(readProjectFile("messages/en.json")));
    const es = collectValues(JSON.parse(readProjectFile("messages/es.json")));

    expect(en.join("\n")).not.toContain("Supabase");
    expect(es.join("\n")).not.toContain("Supabase");
  });
});
