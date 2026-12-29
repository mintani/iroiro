import { contrastRatio, hexToRgb, oklchToRgb, type PaletteEntry, type Rgb } from "@/lib/color";
import {
  buildThemePair,
  type DarkMode,
  mantineFill,
  mantineShades,
  type RenderOptions,
  TARGET_IDS,
  type TargetId,
  TARGETS,
} from "@/lib/theme";
import ts from "typescript";
import { describe, expect, it } from "vitest";

const PALETTE: PaletteEntry[] = ["#2a6378", "#234267", "#dd623e", "#8dcdbb", "#e1ad48"].map(
  (hex) => ({ color: hexToRgb(hex) ?? [0, 0, 0], share: 0.2 })
);

const render = (id: TargetId, options: Partial<RenderOptions> = {}): string => {
  const target = TARGETS[id];
  const pair = buildThemePair(PALETTE, { contrast: target.contrast });
  return target.render(pair, PALETTE, { dark: "media", notation: "hex", ...options });
};

/** The custom property names inside the first block that starts with `head`. */
const namesIn = (css: string, head: string): string[] => {
  const start = css.indexOf(head);
  const body = css.slice(css.indexOf("{", start) + 1, css.indexOf("}", start));
  return [...body.matchAll(/--([\w-]+):/g)].map(([, name]) => name);
};

/** The color tokens of the default theme in the shadcn/ui theming docs. */
const SHADCN_TOKENS = [
  "background",
  "foreground",
  "card",
  "card-foreground",
  "popover",
  "popover-foreground",
  "primary",
  "primary-foreground",
  "secondary",
  "secondary-foreground",
  "muted",
  "muted-foreground",
  "accent",
  "accent-foreground",
  "destructive",
  "border",
  "input",
  "ring",
  "chart-1",
  "chart-2",
  "chart-3",
  "chart-4",
  "chart-5",
  "sidebar",
  "sidebar-foreground",
  "sidebar-primary",
  "sidebar-primary-foreground",
  "sidebar-accent",
  "sidebar-accent-foreground",
  "sidebar-border",
  "sidebar-ring",
];

describe("every target", () => {
  it.each(TARGET_IDS)("%s ends with one newline and leaves no gaps", (id) => {
    const text = render(id);
    expect(text).toMatch(/[^\n]\n$/);
    expect(text).not.toMatch(/undefined|NaN|null/);
  });
});

describe("css", () => {
  it.each<[DarkMode, string]>([
    ["media", "@media (prefers-color-scheme: dark) {\n  :root {"],
    ["class", "\n.dark {"],
    ["data", '\n[data-theme="dark"] {'],
  ])("switches to dark with %s", (dark, head) => {
    const css = render("css", { dark });
    expect(css).toContain(head);
    expect(css.split("{").length).toBe(css.split("}").length);
  });

  it("defines the same names in both modes, and all the sample uses", () => {
    const css = render("css", { dark: "class" });
    const names = namesIn(css, ":root");
    expect(namesIn(css, ".dark")).toEqual(names);
    const sample = TARGETS.css.usage({ dark: "class", notation: "hex" })?.text ?? "";
    for (const [, name] of sample.matchAll(/var\(--([\w-]+)\)/g)) expect(names).toContain(name);
  });
});

describe("shadcn", () => {
  it("writes exactly the official color tokens in both modes", () => {
    const css = render("shadcn");
    expect(namesIn(css, ":root")).toEqual(SHADCN_TOKENS);
    expect(namesIn(css, ".dark")).toEqual(SHADCN_TOKENS);
  });

  it("keeps text readable after rounding to oklch", () => {
    const css = render("shadcn", { notation: "oklch" });
    const light = css.slice(0, css.indexOf(".dark"));
    const read = (name: string): Rgb => {
      const match = light.match(new RegExp(`--${name}: oklch\\(([\\d.]+)% ([\\d.]+) ([\\d.]+)\\)`));
      const [l, c, h] = (match ?? []).slice(1).map(Number);
      return oklchToRgb({ l: l / 100, c, h });
    };
    for (const [front, back] of [
      ["foreground", "accent"],
      ["muted-foreground", "muted"],
      ["primary-foreground", "primary"],
      ["destructive", "background"],
    ]) {
      expect(contrastRatio(read(front), read(back))).toBeGreaterThanOrEqual(4.5);
    }
  });
});

describe("tailwind", () => {
  it("maps every variable to a color utility", () => {
    const css = render("tailwind", { dark: "class" });
    const mapped = [...css.matchAll(/--color-([\w-]+): var\(--\1\);/g)].map(([, name]) => name);
    expect(mapped).toEqual(namesIn(css, ":root"));
  });

  it("only overrides the dark variant when the system setting is not used", () => {
    expect(render("tailwind", { dark: "media" })).not.toContain("@custom-variant");
    expect(render("tailwind", { dark: "class" })).toContain("(&:where(.dark, .dark *))");
    expect(render("tailwind", { dark: "data" })).toContain("[data-theme=dark]");
  });
});

describe("typescript targets", () => {
  it.each<[TargetId, DarkMode]>([
    ["mui", "media"],
    ["mui", "class"],
    ["mui", "data"],
    ["mantine", "media"],
  ])("%s parses with dark set to %s", (id, dark) => {
    const { diagnostics } = ts.transpileModule(render(id, { dark }), { reportDiagnostics: true });
    expect(diagnostics).toEqual([]);
  });

  it("keeps the label of a hovered MUI button readable", () => {
    const pairs = [...render("mui").matchAll(/dark: '(#\w+)',\s+contrastText: '(#\w+)'/g)];
    expect(pairs).toHaveLength(6);
    for (const [, dark, text] of pairs) {
      const ratio = contrastRatio(hexToRgb(dark) ?? [0, 0, 0], hexToRgb(text) ?? [0, 0, 0]);
      expect(ratio).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("gives Mantine ten shades with readable fills and tints", () => {
    for (const { color } of [...PALETTE, { color: [255, 255, 0] as Rgb }]) {
      const fill = mantineFill(color);
      const shades = mantineShades(fill);
      expect(shades).toHaveLength(10);
      expect(shades[6]).toEqual(fill);
      expect(contrastRatio([255, 255, 255], fill)).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio([255, 255, 255], shades[7])).toBeGreaterThanOrEqual(4.5);
      expect(contrastRatio(shades[9], shades[2])).toBeGreaterThanOrEqual(4.5);
    }
  });

  it("keeps Mantine's dark fills visible on the page", () => {
    const { tokens } = buildThemePair(PALETTE, { contrast: 4.5 }).dark;
    for (const name of ["primary", "secondary", "accent"] as const) {
      expect(contrastRatio(mantineFill(tokens[name]), tokens.background)).toBeGreaterThanOrEqual(3);
    }
  });
});

describe("data", () => {
  it("prefixes the dark SCSS variables", () => {
    const scss = render("scss");
    expect(scss).toMatch(/^\$primary: #[0-9a-f]{6};$/m);
    expect(scss).toMatch(/^\$dark-primary: #[0-9a-f]{6};$/m);
  });

  it("writes Design Tokens colors for the palette and both modes", () => {
    const json = JSON.parse(render("json"));
    expect(Object.keys(json)).toEqual(["palette", "light", "dark"]);
    expect(Object.keys(json.light)).toEqual(Object.keys(json.dark));
    expect(json.light.$type).toBe("color");
    expect(json.palette["1"].$value).toEqual({
      colorSpace: "srgb",
      components: [0.1647, 0.3882, 0.4706],
      hex: "#2a6378",
    });
  });

  it("lists the palette as hex", () => {
    expect(render("hex")).toBe("#2a6378\n#234267\n#dd623e\n#8dcdbb\n#e1ad48\n");
  });
});
