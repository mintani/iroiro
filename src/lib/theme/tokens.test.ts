import { contrastRatio, hexToRgb, type PaletteEntry, type Rgb, rgbToHex } from "@/lib/color";
import { buildThemePair, CHART_SIZE, checkTokens, describePair } from "@/lib/theme";
import { describe, expect, it } from "vitest";

const palette = (...hexes: string[]): PaletteEntry[] =>
  hexes.map((hex) => ({ color: hexToRgb(hex) ?? [0, 0, 0], share: 1 / hexes.length }));

const SUNSET = palette("#2a6378", "#234267", "#dd623e", "#8dcdbb", "#e1ad48", "#9f578a");

/** A fixed spread of palettes: every hue, near white, near black, gray, and single colors. */
const SPREAD: PaletteEntry[][] = [
  SUNSET,
  palette("#ffffff"),
  palette("#000000"),
  palette("#808080", "#c0c0c0"),
  palette("#ffff00", "#fffde7"),
  palette("#0000ff", "#00ff00", "#ff0000"),
  palette("#fafafa", "#f5f5f5", "#ffd54f"),
  ...Array.from({ length: 24 }, (_unused, index): PaletteEntry[] => {
    const wave = (offset: number) => Math.round(127.5 + 127.5 * Math.sin(index * 1.7 + offset));
    const first: Rgb = [wave(0), wave(2), wave(4)];
    const second: Rgb = [wave(1), wave(5), wave(3)];
    return [
      { color: first, share: 0.7 },
      { color: second, share: 0.3 },
    ];
  }),
];

const MODES = ["light", "dark"] as const;

describe("buildThemePair", () => {
  it.each([3, 4.5])("clears every measured pair with brand colors at %s:1", (contrast) => {
    const failures: string[] = [];
    for (const colors of SPREAD) {
      const pair = buildThemePair(colors, { contrast });
      for (const mode of MODES) {
        for (const row of checkTokens(pair[mode].tokens, contrast)) {
          if (!row.pass)
            failures.push(`${rgbToHex(colors[0].color)} ${mode} ${row.front} ${row.ratio}`);
        }
      }
    }
    expect(failures).toEqual([]);
  });

  it("keeps destructive text readable on its own tint", () => {
    const { tokens } = buildThemePair(SUNSET).dark;
    const tint = tokens.destructive.map((channel, index) =>
      Math.round(channel * 0.3 + tokens.card[index] * 0.7)
    ) as unknown as Rgb;
    expect(contrastRatio(tokens.destructive, tint)).toBeGreaterThanOrEqual(4.5);
  });

  it("gives five chart colors that stand out from the card", () => {
    for (const colors of SPREAD) {
      const pair = buildThemePair(colors);
      for (const mode of MODES) {
        const { charts, card } = pair[mode].tokens;
        expect(charts).toHaveLength(CHART_SIZE);
        expect(new Set(charts.map(rgbToHex)).size).toBe(CHART_SIZE);
        for (const color of charts) expect(contrastRatio(color, card)).toBeGreaterThanOrEqual(3);
      }
    }
  });

  it("takes the primary from the palette index it is given", () => {
    const pair = buildThemePair(palette("#234267", "#dd623e"), { primaryIndex: 0 });
    expect(rgbToHex(pair.light.tokens.primary)).toBe("#234267");
  });

  it("records the colors it had to move and leaves the others out", () => {
    const pair = buildThemePair(palette("#dd623e", "#234267"), { contrast: 4.5 });
    const moved = pair.light.changes.map(({ token }) => token);
    expect(moved).toContain("primary");
    expect(moved).not.toContain("secondary");
  });
});

describe("describePair", () => {
  it("says when the primary only works as a fill", () => {
    const notes = describePair(buildThemePair(palette("#dd623e", "#234267")));
    expect(notes.some((note) => note.includes("under 4.5:1 as text"))).toBe(true);
  });

  it("warns when the primary looks like the destructive color", () => {
    const notes = describePair(buildThemePair(palette("#d01c1f")));
    expect(notes.some((note) => note.includes("look alike"))).toBe(true);
  });
});
