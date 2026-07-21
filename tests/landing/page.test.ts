import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function readProjectFile(path: string) {
  return readFileSync(join(root, path), "utf8");
}

describe("public pages", () => {
  it("keeps the landing public and links to login and demo request", () => {
    const page = readProjectFile("app/page.tsx");

    expect(page).toContain("PublicLayout");
    expect(page).toContain('href="/login"');
    expect(page).toContain('href="/contact"');
    expect(page).toContain("public.heroSubtitle");
  });

  it("uses independent public routes instead of same-page anchors", () => {
    const navbar = readProjectFile(
      "src/features/public-site/public-layout.tsx"
    );

    expect(readProjectFile("app/about/page.tsx")).toContain("AboutPage");
    expect(readProjectFile("app/how-it-works/page.tsx")).toContain(
      "HowItWorksPage"
    );
    expect(readProjectFile("app/contact/page.tsx")).toContain("ContactPage");
    expect(navbar).toContain('href: "/about"');
    expect(navbar).toContain('href: "/how-it-works"');
    expect(navbar).toContain('href: "/contact"');
    expect(navbar).not.toContain('href: "#about"');
  });

  it("keeps the public navigation fixed and mobile accessible", () => {
    const navbar = readProjectFile(
      "src/features/public-site/public-layout.tsx"
    );

    expect(navbar).toContain("fixed left-0 right-0 top-0");
    expect(navbar).toContain("material-glass-readable");
    expect(navbar).toContain("shadow-floating");
    expect(navbar).toContain("pt-[88px]");
    expect(navbar).toContain("aria-modal");
    expect(navbar).toContain("Escape");
    expect(navbar).toContain("LanguageSwitcher");
    expect(navbar).toContain("ThemeToggle");
    expect(navbar).toContain("!absolute left-3 right-3 top-3");
    expect(navbar).toContain("left-3 right-3 top-3");
    expect(navbar).toContain("max-h-[calc(100dvh-1.5rem)]");
    expect(navbar).toContain("sm:left-auto");
  });
});
