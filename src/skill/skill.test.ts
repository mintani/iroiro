// @vitest-environment node
import { hexToRgb } from "@/lib/color";
import { TARGET_IDS, TARGETS } from "@/lib/theme";
import { shrink } from "@/skill/decode";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { encode as encodeJpeg } from "jpeg-js";
import { PNG } from "pngjs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const BUNDLE = "skills/theme-colors/scripts/theme-colors.mjs";
const WASM = "skills/theme-colors/scripts/webp_dec.wasm";

/** An 8 by 8 lossless WebP filled with #dd623e. */
const WEBP = "UklGRh4AAABXRUJQVlA4TBEAAAAvB8ABAAdQsXbXp/+BiOh/AAA=";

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
    const result = run(create(), "--target", "json");
    expect(result.status).toBe(0);
    const color = hexToRgb(JSON.parse(result.stdout).palette["1"].$value.hex) ?? [0, 0, 0];
    for (const [index, channel] of [221, 98, 62].entries()) {
      expect(Math.abs(color[index] - channel)).toBeLessThanOrEqual(3);
    }
  });

  it.each(TARGET_IDS)("writes %s for both modes from colors alone", (target) => {
    const result = run("--color", "#dd623e", "--color", "234267", "--target", target);
    expect(result.status).toBe(0);
    expect(result.stdout).toMatch(target === "hex" ? /^#dd623e\n#234267\n$/ : /dark/i);
    expect(result.stderr).toContain(TARGETS[target].place);
    expect(result.stderr).not.toContain("LOW");
  });

  it("uses the first color as the primary", () => {
    const result = run("--color", "#234267", "--color", "#dd623e");
    expect(result.stdout).toContain("--primary: #234267;");
  });

  it("writes a new file but does not replace one without --force", () => {
    const out = join(dir, "theme.css");
    const image = png("out.png", [35, 66, 103, 255]);
    const first = run(image, "--dark", "class", "--out", out);
    expect(first.status).toBe(0);
    expect(first.stdout).toBe("");
    expect(readFileSync(out, "utf8")).toContain(".dark {");

    writeFileSync(out, "mine");
    expect(run(image, "--out", out).status).toBe(1);
    expect(readFileSync(out, "utf8")).toBe("mine");
    expect(run(image, "--out", out, "--force").status).toBe(0);
  });

  it("exits with 2 for bad arguments and 1 for an unreadable image", () => {
    const image = png("args.png", [35, 66, 103, 255]);
    const mistakes = [
      [],
      [image, "--color", "#dd623e"],
      ["--color", "tomato"],
      [image, "--colors", "99"],
      [image, "--target", "bootstrap"],
      [image, "--target", "mantine", "--dark", "class"],
      [image, "--target", "mui", "--notation", "oklch"],
    ];
    expect(mistakes.map((args) => run(...args).status)).toEqual(mistakes.map(() => 2));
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
