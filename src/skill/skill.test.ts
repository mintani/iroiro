// @vitest-environment node
import { contrastRatio, hexToRgb, type PaletteEntry } from "@/lib/color";
import { shrink } from "@/skill/decode";
import { buildThemes, checkContrast, renderFile } from "@/skill/theme-files";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encode as encodeJpeg } from "jpeg-js";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const BUNDLE = "skills/iroiro/scripts/iroiro.mjs";
const WASM = "skills/iroiro/scripts/webp_dec.wasm";

/** An 8 by 8 lossless WebP filled with #dd623e. */
const WEBP = "UklGRh4AAABXRUJQVlA4TBEAAAAvB8ABAAdQsXbXp/+BiOh/AAA=";

const palette = (...hexes: string[]): PaletteEntry[] =>
  hexes.map((hex) => ({ color: hexToRgb(hex) ?? [0, 0, 0], share: 1 / hexes.length }));

/** A flat RGBA image. */
const flat = (rgba: number[], size = 32) => ({
  width: size,
  height: size,
  data: Buffer.from(Array.from({ length: size * size }, () => rgba).flat()),
});

let dir = "";
beforeAll(() => {
  dir = mkdtempSync(join(tmpdir(), "iroiro-skill-"));
});
afterAll(() => rmSync(dir, { recursive: true, force: true }));

const file = (name: string, bytes: Uint8Array): string => {
  const path = join(dir, name);
  writeFileSync(path, bytes);
  return path;
};

const png = (name: string, rgba: number[]): string => {
  const image = new PNG({ width: 32, height: 32 });
  flat(rgba).data.copy(image.data);
  return file(name, PNG.sync.write(image));
};

/** Runs the committed bundle under Node, the way an agent does. */
const run = (...args: string[]) => spawnSync("node", [BUNDLE, ...args], { encoding: "utf8" });

describe("skill bundle", () => {
  it("matches the source it is built from", () => {
    const fresh = join(dir, "fresh.mjs");
    execFileSync("bun", ["build", "src/skill/cli.ts", "--target=node", `--outfile=${fresh}`]);
    const current = readFileSync(BUNDLE, "utf8") === readFileSync(fresh, "utf8");
    expect(current, "Run `bun run build:skill` and commit the result.").toBe(true);
    expect(
      readFileSync(WASM).equals(readFileSync("node_modules/@jsquash/webp/codec/dec/webp_dec.wasm"))
    ).toBe(true);
  });

  it.each([
    ["png", () => png("flat.png", [221, 98, 62, 255])],
    ["jpeg", () => file("flat.jpg", encodeJpeg(flat([221, 98, 62, 255]), 95).data)],
    ["webp", () => file("flat.webp", Buffer.from(WEBP, "base64"))],
  ])("reads %s", (_name, create) => {
    const result = run(create(), "--format", "json");
    expect(result.status).toBe(0);
    const color = hexToRgb(JSON.parse(result.stdout).palette[0].hex) ?? [0, 0, 0];
    for (const [index, channel] of [221, 98, 62].entries()) {
      expect(Math.abs(color[index] - channel)).toBeLessThanOrEqual(3);
    }
  });

  it("writes to a file and keeps stdout empty", () => {
    const out = join(dir, "theme.css");
    const result = run(png("out.png", [35, 66, 103, 255]), "--out", out);
    expect(result.status).toBe(0);
    expect(result.stdout).toBe("");
    expect(readFileSync(out, "utf8")).toContain(".dark {");
  });

  it("exits with 2 for bad arguments and 1 for an unreadable image", () => {
    const image = png("args.png", [35, 66, 103, 255]);
    expect(run().status).toBe(2);
    expect(run(image, "--colors", "99").status).toBe(2);
    expect(run(image, "--format", "less").status).toBe(2);
    expect(run(file("note.txt", Buffer.from("not an image"))).status).toBe(1);
    expect(run(png("clear.png", [0, 0, 0, 0])).status).toBe(1);
  });
});

describe("shrink", () => {
  it("caps the long side and ignores the color of transparent pixels", () => {
    const data = new Uint8ClampedArray([200, 100, 50, 255, 0, 0, 0, 0]);
    const result = shrink({ data, width: 2, height: 1 }, 1);
    expect([result.width, result.height]).toEqual([1, 1]);
    expect([...result.data.slice(0, 3)]).toEqual([200, 100, 50]);
  });
});

describe("theme files", () => {
  const cases = [
    palette("#f7e27c", "#fdfdfd"),
    palette("#1d2b5c", "#0b0b10"),
    palette("#dd623e", "#234267", "#8dcdbb"),
    palette("#808080"),
  ];

  it.each([3, 4.5, 7])("brings the primary to %s:1 and keeps its label readable", (target) => {
    for (const entry of cases) {
      const themes = buildThemes(entry, target);
      for (const { theme } of [themes.light, themes.dark]) {
        expect(contrastRatio(theme.primary, theme.background)).toBeGreaterThanOrEqual(target);
        expect(contrastRatio(theme.primaryForeground, theme.primary)).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it("leaves a primary that already passes alone", () => {
    const { theme, originalPrimary } = buildThemes(palette("#234267"), 3).light;
    expect(theme.primary).toEqual(originalPrimary);
  });

  it("flags a filled color that is too close to the background", () => {
    const { theme } = buildThemes(cases[2], 3).dark;
    const row = checkContrast(theme).find(({ pair }) => pair === "secondary on background");
    expect(row?.pass).toBe(false);
  });

  it("puts both modes in every format", () => {
    const themes = buildThemes(cases[2], 3);
    const render = (format: Parameters<typeof renderFile>[0]) =>
      renderFile(format, themes, cases[2], "hex");
    expect(render("css")).toMatch(/^:root \{[^}]+\}\n\n\.dark \{[^}]+\}\n$/);
    expect(render("tailwind")).toContain("--color-primary: var(--primary);");
    expect(render("scss")).toMatch(/^\$primary: #/m);
    expect(render("scss")).toMatch(/^\$dark-primary: #/m);
    const json = JSON.parse(render("json"));
    expect(Object.keys(json.light)).toEqual(Object.keys(json.dark));
    expect(renderFile("css", themes, cases[2], "oklch")).toContain("--primary: oklch(");
  });
});
