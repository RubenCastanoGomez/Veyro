import { readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const root = process.cwd();

function projectFile(path: string) {
  return join(root, path);
}

function pngDimensions(path: string) {
  const png = readFileSync(projectFile(path));

  expect(png.subarray(1, 4).toString("ascii")).toBe("PNG");

  return {
    height: png.readUInt32BE(20),
    width: png.readUInt32BE(16)
  };
}

describe("Veyro final brand assets", () => {
  it("keeps the approved vectors as the canonical masters", () => {
    const navy = readFileSync(
      projectFile("assets/brand/master/veyro-symbol-navy.svg"),
      "utf8"
    );
    const offwhite = readFileSync(
      projectFile("assets/brand/master/veyro-symbol-offwhite.svg"),
      "utf8"
    );

    expect(navy).toContain('viewBox="0 0 220 214"');
    expect(navy).toContain('fill="#0A2342"');
    expect(offwhite).toContain('viewBox="0 0 220 214"');
    expect(offwhite).toContain('fill="#F7F4EC"');
  });

  it("exports native icons and splash at their configured dimensions", () => {
    expect(pngDimensions("apps/mobile/assets/icon.png")).toEqual({
      height: 1024,
      width: 1024
    });
    expect(pngDimensions("apps/mobile/assets/adaptive-icon.png")).toEqual({
      height: 1024,
      width: 1024
    });
    expect(pngDimensions("apps/mobile/assets/splash-icon.png")).toEqual({
      height: 512,
      width: 512
    });
  });

  it("exports browser, PWA, Apple and social derivatives at exact sizes", () => {
    const assets = [
      ["public/icons/favicon-16x16.png", 16, 16],
      ["public/icons/favicon-32x32.png", 32, 32],
      ["public/icons/favicon-48x48.png", 48, 48],
      ["public/icons/apple-touch-icon.png", 180, 180],
      ["public/icons/pwa-icon-192x192.png", 192, 192],
      ["public/icons/pwa-icon-512x512.png", 512, 512],
      ["public/icons/pwa-maskable-512x512.png", 512, 512],
      ["public/images/veyro-open-graph.png", 1200, 630]
    ] as const;

    for (const [path, width, height] of assets) {
      expect(pngDimensions(path), path).toEqual({ height, width });
    }
  });

  it("uses only the official symbol in the Next icon entrypoint", () => {
    const icon = readFileSync(projectFile("app/icon.svg"), "utf8");
    const master = readFileSync(
      projectFile("assets/brand/master/veyro-symbol-navy.svg"),
      "utf8"
    );

    expect(icon).toBe(master);
  });
});
