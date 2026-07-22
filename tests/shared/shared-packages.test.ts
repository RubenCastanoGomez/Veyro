import { readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

import {
  ACTIVE_EVENT_HEADER,
  MOBILE_API_BASE_PATH,
  MOBILE_API_VERSION,
  type MobileApiError
} from "@veyro/api-contracts";
import type { AppRole, TransferStatus } from "@veyro/domain";
import {
  dictionaries,
  getDictionary,
  localeFromAcceptLanguage,
  translate
} from "@veyro/i18n";
import {
  createLocationSchema,
  signInSchema,
  TRANSFER_NOTES_MAX_LENGTH,
  transferNotesSchema
} from "@veyro/validation";

const root = process.cwd();
const packageNames = ["domain", "validation", "i18n", "api-contracts"];

function collectObjectPaths(value: unknown, prefix = ""): string[] {
  if (!value || typeof value !== "object" || Array.isArray(value)) {
    return [prefix];
  }

  return Object.entries(value).flatMap(([key, nestedValue]) =>
    collectObjectPaths(nestedValue, prefix ? `${prefix}.${key}` : key)
  );
}

describe("shared runtime-neutral packages", () => {
  it("exposes the domain types through the web compatibility module", () => {
    const role: AppRole = "driver";
    const status: TransferStatus = "assigned";
    const compatibilityModule = readFileSync(
      join(root, "src/types/domain.ts"),
      "utf8"
    );

    expect(role).toBe("driver");
    expect(status).toBe("assigned");
    expect(compatibilityModule).toContain('export * from "@veyro/domain"');
  });

  it("keeps auth, location and transfer-note validation portable", () => {
    expect(
      signInSchema.safeParse({
        email: "driver@example.com",
        password: "secret"
      }).success
    ).toBe(true);
    expect(transferNotesSchema.parse("  North gate  ")).toBe("North gate");
    expect(() =>
      transferNotesSchema.parse("a".repeat(TRANSFER_NOTES_MAX_LENGTH + 1))
    ).toThrow();
    expect(
      createLocationSchema.safeParse({
        address: "Palma Airport",
        eventId: "11111111-1111-4111-8111-111111111111",
        formattedAddress: "Palma de Mallorca Airport, Spain",
        geocodingProvider: "nominatim",
        latitude: 39.5517,
        longitude: 2.7388,
        name: "Airport",
        type: "airport"
      }).success
    ).toBe(true);
  });

  it("shares the unchanged English and Spanish dictionary structure", () => {
    const englishPaths = collectObjectPaths(dictionaries.en).sort();
    const spanishPaths = collectObjectPaths(dictionaries.es).sort();

    expect(spanishPaths).toEqual(englishPaths);
    expect(localeFromAcceptLanguage("es-ES,es;q=0.9,en;q=0.8")).toBe("es");
    expect(translate(getDictionary("en"), "navigation.dashboard")).toBeTruthy();
  });

  it("defines versioned mobile contracts without implementing endpoints", () => {
    const error: MobileApiError = {
      code: "validation_failed",
      correlationId: "correlation-id",
      fieldErrors: { email: "validation.emailRequired" },
      messageKey: "errors.validationFailed",
      retryable: false
    };

    expect(MOBILE_API_VERSION).toBe("v1");
    expect(MOBILE_API_BASE_PATH).toBe("/api/mobile/v1");
    expect(ACTIVE_EVENT_HEADER).toBe("x-veyro-event-id");
    expect(error.code).toBe("validation_failed");
  });

  it("keeps every shared package free from platform dependencies", () => {
    const bannedPackageRoots = ["next", "react", "@supabase", "server-only"];
    const bannedGlobals = /\b(?:document|navigator|window)\b/;

    for (const packageName of packageNames) {
      const packageDirectory = join(root, "packages", packageName);
      const manifest = JSON.parse(
        readFileSync(join(packageDirectory, "package.json"), "utf8")
      ) as { exports?: unknown };
      const sourceFiles = readdirSync(packageDirectory).filter((file) =>
        file.endsWith(".ts")
      );

      expect(manifest.exports).toBeTruthy();
      expect(sourceFiles).toContain("index.ts");

      for (const sourceFile of sourceFiles) {
        const source = readFileSync(join(packageDirectory, sourceFile), "utf8");
        const importSpecifiers = [
          ...source.matchAll(/\b(?:from|import)\s*\(?\s*["']([^"']+)["']/g)
        ].map((match) => match[1]);

        for (const specifier of importSpecifiers) {
          expect(
            bannedPackageRoots.some(
              (rootName) =>
                specifier === rootName || specifier.startsWith(`${rootName}/`)
            ),
            `${packageName}/${sourceFile} imports ${specifier}`
          ).toBe(false);
        }

        expect(
          source,
          `${packageName}/${sourceFile} uses a DOM global`
        ).not.toMatch(bannedGlobals);
      }
    }
  });
});
