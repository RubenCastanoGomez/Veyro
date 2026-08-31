import { execFileSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const textFilePattern =
  /\.(css|json|md|mjs|svg|ts|tsx|txt|yaml|yml)$|(^|\/)(README|PLAN|ROADMAP|ARCHITECTURE|DATABASE|DEPLOYMENT|BRANDING|DESIGN_SYSTEM|LANDING_PAGE|LIVE_MAP|MVP_CHECKLIST|UI_REDESIGN_SUMMARY)$/;

function collectTextFiles(directory: string): string[] {
  // Scan authored files, including new work, without traversing generated Pods.
  return execFileSync(
    "git",
    ["ls-files", "--cached", "--others", "--exclude-standard", "-z"],
    { cwd: directory, encoding: "utf8" }
  )
    .split("\0")
    .filter((file) => file && textFilePattern.test(file))
    .map((file) => join(directory, file));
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
