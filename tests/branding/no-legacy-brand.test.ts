import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const ignoredDirectories = new Set([
  ".next",
  ".git",
  "node_modules",
  ".codex",
  ".agents"
]);
const textFilePattern =
  /\.(css|json|md|mjs|svg|ts|tsx|txt|yaml|yml)$|(^|\/)(README|PLAN|ROADMAP|ARCHITECTURE|DATABASE|DEPLOYMENT|BRANDING|DESIGN_SYSTEM|LANDING_PAGE|LIVE_MAP|MVP_CHECKLIST|UI_REDESIGN_SUMMARY)$/;

function collectTextFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((entry) => {
    const absolutePath = join(directory, entry);
    const stats = statSync(absolutePath);

    if (stats.isDirectory()) {
      return ignoredDirectories.has(entry)
        ? []
        : collectTextFiles(absolutePath);
    }

    return textFilePattern.test(absolutePath) ? [absolutePath] : [];
  });
}

describe("legacy brand references", () => {
  it("does not keep the previous product name in visible project files", () => {
    const legacyBrand = ["Trans", "phere"].join("");
    const legacyDomain = ["trans", "phere"].join("");
    const filesWithLegacyBrand = collectTextFiles(process.cwd()).filter(
      (file) => {
        const content = readFileSync(file, "utf8");

        return content.includes(legacyBrand) || content.includes(legacyDomain);
      }
    );

    expect(filesWithLegacyBrand).toEqual([]);
  });
});
