import {
  type ColorFormat,
  contrastRatio,
  ensureContrast,
  onSurface,
  type PaletteEntry,
  type Rgb,
  rgbToHex,
  SLOTS,
  suggestTheme,
  type Theme,
  toCssVariables,
  toScss,
} from "@/lib/color";

/** The files the skill writes. */
export const FORMATS = ["css", "tailwind", "scss", "json"] as const;
export type FileFormat = (typeof FORMATS)[number];

/** One mode of the theme, with the primary it had before the contrast repair. */
export type ModeTheme = { theme: Theme; originalPrimary: Rgb };

/** Both modes of one theme. */
export type ThemePair = { light: ModeTheme; dark: ModeTheme };

/** One measured pair. `target` is the ratio it has to reach. */
export type ContrastRow = { pair: string; ratio: number; target: number; pass: boolean };

const PAIRS: [keyof Theme, keyof Theme, number][] = [
  ["foreground", "background", 4.5],
  ["primaryForeground", "primary", 4.5],
  ["secondaryForeground", "secondary", 4.5],
  ["accentForeground", "accent", 4.5],
  ["mutedForeground", "muted", 4.5],
  ["primary", "background", 3],
  ["secondary", "background", 3],
  ["accent", "background", 3],
];

/** Rounds a ratio down to two decimals, so one just under a target never reads as reaching it. */
const floorRatio = (ratio: number): number => Math.floor(ratio * 100) / 100;

/**
 * Suggests a theme for one mode, then moves the primary's lightness until it reaches
 * `primaryContrast` against the background. Hue and chroma are kept where sRGB allows.
 */
const buildMode = (
  palette: PaletteEntry[],
  mode: "light" | "dark",
  primaryContrast: number
): ModeTheme => {
  const theme = suggestTheme(palette, mode);
  const primary = ensureContrast(theme.primary, theme.background, primaryContrast);
  return {
    theme: { ...theme, primary, primaryForeground: onSurface(primary) },
    originalPrimary: theme.primary,
  };
};

/** Suggests the light and the dark theme for a palette. */
export const buildThemes = (palette: PaletteEntry[], primaryContrast: number): ThemePair => ({
  light: buildMode(palette, "light", primaryContrast),
  dark: buildMode(palette, "dark", primaryContrast),
});

/** Measures every text pair at 4.5:1 and every filled color against the background at 3:1. */
export const checkContrast = (theme: Theme): ContrastRow[] => {
  const names = new Map(SLOTS);
  return PAIRS.map(([front, back, target]) => {
    const ratio = contrastRatio(theme[front], theme[back]);
    return {
      pair: `${names.get(front)} on ${names.get(back)}`,
      ratio: floorRatio(ratio),
      target,
      pass: ratio >= target,
    };
  });
};

const toHexTheme = (theme: Theme): Record<string, string> =>
  Object.fromEntries(SLOTS.map(([slot]) => [slot, rgbToHex(theme[slot])]));

/** Renders one file that holds both modes. */
export const renderFile = (
  format: FileFormat,
  themes: ThemePair,
  palette: PaletteEntry[],
  notation: ColorFormat
): string => {
  const light = themes.light.theme;
  const dark = themes.dark.theme;
  const css = `${toCssVariables(light, { format: notation })}\n\n${toCssVariables(dark, {
    selector: ".dark",
    format: notation,
  })}`;

  switch (format) {
    case "css":
      return `${css}\n`;
    case "tailwind": {
      const utilities = SLOTS.map(([, name]) => `  --color-${name}: var(--${name});`).join("\n");
      return `${css}\n\n@theme inline {\n${utilities}\n}\n`;
    }
    case "scss":
      return `${toScss(light)}\n\n${toScss(dark).replace(/^\$/gm, "$dark-")}\n`;
    case "json":
      return `${JSON.stringify(
        {
          palette: palette.map(({ color, share }) => ({
            hex: rgbToHex(color),
            share: Math.round(share * 1000) / 1000,
          })),
          light: toHexTheme(light),
          dark: toHexTheme(dark),
          contrast: { light: checkContrast(light), dark: checkContrast(dark) },
        },
        null,
        2
      )}\n`;
  }
};

/** The plain text report the command prints next to the file. */
export const renderReport = (palette: PaletteEntry[], themes: ThemePair): string => {
  const lines = [
    `palette: ${palette
      .map(({ color, share }) => `${rgbToHex(color)} ${(share * 100).toFixed(1)}%`)
      .join(", ")}`,
  ];
  for (const mode of ["light", "dark"] as const) {
    const { theme, originalPrimary } = themes[mode];
    lines.push("", mode);
    for (const { pair, ratio, target, pass } of checkContrast(theme)) {
      const verdict = pass ? "ok " : "LOW";
      lines.push(`  ${verdict} ${ratio.toFixed(2)}:1 (needs ${target}:1)  ${pair}`);
    }
    const before = rgbToHex(originalPrimary);
    const after = rgbToHex(theme.primary);
    if (before !== after) {
      const ratio = floorRatio(contrastRatio(originalPrimary, theme.background)).toFixed(2);
      lines.push(`  primary changed from ${before} (${ratio}:1 on background) to ${after}`);
    }
    if (contrastRatio(theme.primary, theme.background) < 4.5) {
      lines.push("  primary is under 4.5:1 on background: fine for buttons, not for text or links");
    }
  }
  return `${lines.join("\n")}\n`;
};
