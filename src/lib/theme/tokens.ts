import {
  clampOklchToGamut,
  contrastRatio,
  deltaEOk,
  ensureContrast,
  onSurface,
  type PaletteEntry,
  type Rgb,
  rgbToHex,
  rgbToOklch,
  suggestTheme,
  type Theme,
} from "@/lib/color";

/** Light or dark. */
export type Mode = "light" | "dark";

/** Smallest ratio for body text, WCAG 2.2 AA (1.4.3). */
export const TEXT_CONTRAST = 4.5;

/** Smallest ratio for controls and their borders, WCAG 2.2 AA (1.4.11). */
export const CONTROL_CONTRAST = 3;

/** Added to every ratio that is aimed for, so rounding a color to oklch never drops it below. */
const MARGIN = 0.05;

/** Red that reads as destructive, whatever the image looks like. */
const DESTRUCTIVE = { c: 0.2, h: 27 };

/** The strongest tint of the destructive color shadcn/ui puts behind destructive text, on hover. */
const DESTRUCTIVE_TINT: Record<Mode, number> = { light: 0.2, dark: 0.3 };

/** Chroma of the soft surfaces behind hovered rows and quiet buttons. */
const SOFT_CHROMA = 0.03;

/** Perceptual gap two chart colors have to open up to be told apart. */
const CHART_GAP = 0.1;

/** Perceptual gap below which a moved color still looks the same, so it is not reported. */
const VISIBLE_CHANGE = 0.01;

/** Number of chart colors. */
export const CHART_SIZE = 5;

/** Lightness each surface adds to the background. */
const SURFACE_STEPS: Record<
  Mode,
  { card: number; popover: number; soft: number; sidebar: number }
> = {
  light: { card: 0.03, popover: 0.03, soft: -0.045, sidebar: -0.015 },
  dark: { card: 0.035, popover: 0.055, soft: 0.1, sidebar: 0.02 },
};

/** Every color the targets draw from: the suggested theme plus what component libraries need. */
export type Tokens = Theme & {
  card: Rgb;
  cardForeground: Rgb;
  popover: Rgb;
  popoverForeground: Rgb;
  destructive: Rgb;
  destructiveForeground: Rgb;
  /** Border of a form control. Unlike `border`, it has to be seen. */
  input: Rgb;
  /** Focus ring. */
  ring: Rgb;
  /** Quiet filled surface in the secondary hue. */
  secondarySoft: Rgb;
  secondarySoftForeground: Rgb;
  /** Hover and selection surface in the primary hue. */
  primarySoft: Rgb;
  primarySoftForeground: Rgb;
  charts: Rgb[];
  sidebar: Rgb;
};

/** A color that was visibly moved to reach its ratio. */
export type Change = { token: "primary" | "secondary" | "accent"; from: Rgb; to: Rgb };

/** One mode of the theme. */
export type ModeTokens = { tokens: Tokens; changes: Change[] };

/** Both modes. */
export type ThemePair = Record<Mode, ModeTokens>;

/** Options for `buildThemePair`. */
export type ThemeOptions = {
  /** Smallest ratio of the primary, secondary and accent to every surface. */
  contrast?: number;
  /** Palette index to use as the primary. */
  primaryIndex?: number;
};

/** Moves a color's lightness until it clears `target` on every surface. */
const ensureOnAll = (color: Rgb, surfaces: Rgb[], target: number): Rgb =>
  // Surfaces of one mode sit on the same side of the scale, so clearing the next one never undoes
  // the one before it.
  surfaces.reduce((current, surface) => ensureContrast(current, surface, target + MARGIN), color);

const mix = (top: Rgb, bottom: Rgb, alpha: number): Rgb => [
  Math.round(top[0] * alpha + bottom[0] * (1 - alpha)),
  Math.round(top[1] * alpha + bottom[1] * (1 - alpha)),
  Math.round(top[2] * alpha + bottom[2] * (1 - alpha)),
];

/** Picks colors that can be told apart: the palette first, then hue steps away from the primary. */
const buildCharts = (theme: Theme, palette: PaletteEntry[], surfaces: Rgb[]): Rgb[] => {
  const base = rgbToOklch(theme.primary);
  const steps = Array.from({ length: 11 }, (_unused, index) =>
    clampOklchToGamut({
      l: base.l + (index % 2 === 0 ? 0.08 : -0.08),
      c: Math.max(base.c, 0.1),
      h: base.h + (index + 1) * 30,
    })
  );
  const colorful = palette.map(({ color }) => color).filter((color) => rgbToOklch(color).c >= 0.03);
  const charts: Rgb[] = [];
  for (const candidate of [theme.primary, ...colorful, theme.secondary, theme.accent, ...steps]) {
    const color = ensureOnAll(candidate, surfaces, CONTROL_CONTRAST);
    if (charts.every((other) => deltaEOk(other, color) >= CHART_GAP)) charts.push(color);
    if (charts.length === CHART_SIZE) break;
  }
  return charts;
};

const buildMode = (palette: PaletteEntry[], mode: Mode, options: ThemeOptions): ModeTokens => {
  const contrast = options.contrast ?? CONTROL_CONTRAST;
  const base = suggestTheme(palette, mode, { primaryIndex: options.primaryIndex });
  const step = SURFACE_STEPS[mode];
  const ground = rgbToOklch(base.background);

  /** A surface next to the background, in the background's own tint. */
  const surface = (offset: number): Rgb =>
    clampOklchToGamut({ ...ground, l: Math.min(0.995, ground.l + offset) });
  const soft = (source: Rgb): Rgb => {
    const { c, h } = rgbToOklch(source);
    return clampOklchToGamut({ l: ground.l + step.soft, c: Math.min(c, SOFT_CHROMA), h });
  };

  const card = surface(step.card);
  const popover = surface(step.popover);
  const sidebar = surface(step.sidebar);
  const surfaces = [base.background, card, popover, sidebar];

  const primary = ensureOnAll(base.primary, surfaces, contrast);
  const secondary = ensureOnAll(base.secondary, surfaces, contrast);
  const accent = ensureOnAll(base.accent, surfaces, contrast);
  const label = (fill: Rgb): Rgb => ensureContrast(onSurface(fill), fill, TEXT_CONTRAST + MARGIN);

  const secondarySoft = soft(secondary);
  const primarySoft = soft(primary);
  const foreground = ensureOnAll(
    base.foreground,
    [...surfaces, base.muted, secondarySoft, primarySoft],
    TEXT_CONTRAST
  );

  let destructive = clampOklchToGamut({ ...DESTRUCTIVE, l: mode === "light" ? 0.55 : 0.68 });
  // The tint is made of the color itself, so a second pass settles the small shift of the first.
  for (let pass = 0; pass < 3; pass++) {
    const tint = DESTRUCTIVE_TINT[mode];
    const tinted = surfaces.map((color) => mix(destructive, color, tint));
    destructive = ensureOnAll(destructive, [...surfaces, ...tinted], TEXT_CONTRAST);
  }

  const theme: Theme = {
    ...base,
    foreground,
    primary,
    primaryForeground: label(primary),
    secondary,
    secondaryForeground: label(secondary),
    accent,
    accentForeground: label(accent),
    mutedForeground: ensureOnAll(base.mutedForeground, [base.muted, ...surfaces], TEXT_CONTRAST),
  };

  const changes: Change[] = [];
  for (const token of ["primary", "secondary", "accent"] as const) {
    if (deltaEOk(base[token], theme[token]) >= VISIBLE_CHANGE) {
      changes.push({ token, from: base[token], to: theme[token] });
    }
  }

  return {
    changes,
    tokens: {
      ...theme,
      card,
      cardForeground: foreground,
      popover,
      popoverForeground: foreground,
      destructive,
      destructiveForeground: label(destructive),
      input: ensureOnAll(base.border, surfaces, CONTROL_CONTRAST),
      ring: ensureOnAll(primary, surfaces, CONTROL_CONTRAST),
      secondarySoft,
      secondarySoftForeground: foreground,
      primarySoft,
      primarySoftForeground: foreground,
      charts: buildCharts(theme, palette, surfaces),
      sidebar,
    },
  };
};

/** Builds the light and the dark tokens for a palette. Every target renders from this. */
export const buildThemePair = (palette: PaletteEntry[], options: ThemeOptions = {}): ThemePair => ({
  light: buildMode(palette, "light", options),
  dark: buildMode(palette, "dark", options),
});

/** One measured pair and the ratio it has to reach. */
export type ContrastRow = {
  front: string;
  back: string;
  ratio: number;
  target: number;
  pass: boolean;
};

/** Measures the pairs the targets put on screen. `border` is a divider, so it has no target. */
export const checkTokens = (tokens: Tokens, contrast = CONTROL_CONTRAST): ContrastRow[] => {
  const row = (front: string, back: string, a: Rgb, b: Rgb, target: number): ContrastRow => {
    const ratio = contrastRatio(a, b);
    // Rounded down, so a pair just under its target never reads as reaching it.
    return { front, back, ratio: Math.floor(ratio * 100) / 100, target, pass: ratio >= target };
  };
  const t = tokens;
  return [
    row("foreground", "background", t.foreground, t.background, TEXT_CONTRAST),
    row("foreground", "card", t.foreground, t.card, TEXT_CONTRAST),
    row("foreground", "popover", t.foreground, t.popover, TEXT_CONTRAST),
    row("foreground", "sidebar", t.foreground, t.sidebar, TEXT_CONTRAST),
    row("foreground", "soft surfaces", t.foreground, t.primarySoft, TEXT_CONTRAST),
    row("muted-foreground", "background", t.mutedForeground, t.background, TEXT_CONTRAST),
    row("muted-foreground", "card", t.mutedForeground, t.card, TEXT_CONTRAST),
    row("muted-foreground", "muted", t.mutedForeground, t.muted, TEXT_CONTRAST),
    row("primary-foreground", "primary", t.primaryForeground, t.primary, TEXT_CONTRAST),
    row("secondary-foreground", "secondary", t.secondaryForeground, t.secondary, TEXT_CONTRAST),
    row("accent-foreground", "accent", t.accentForeground, t.accent, TEXT_CONTRAST),
    row(
      "destructive-foreground",
      "destructive",
      t.destructiveForeground,
      t.destructive,
      TEXT_CONTRAST
    ),
    row("destructive", "background", t.destructive, t.background, TEXT_CONTRAST),
    row("primary", "background", t.primary, t.background, contrast),
    row("primary", "card", t.primary, t.card, contrast),
    row("secondary", "background", t.secondary, t.background, contrast),
    row("accent", "background", t.accent, t.background, contrast),
    row("input", "background", t.input, t.background, CONTROL_CONTRAST),
    row("ring", "background", t.ring, t.background, CONTROL_CONTRAST),
  ];
};

/** Plain sentences about what the ratios alone do not show. */
export const describePair = (pair: ThemePair): string[] => {
  const notes: string[] = [];
  for (const mode of ["light", "dark"] as const) {
    const { tokens, changes } = pair[mode];
    for (const { token, from, to } of changes) {
      const before = Math.floor(contrastRatio(from, tokens.background) * 100) / 100;
      const after = Math.floor(contrastRatio(to, tokens.background) * 100) / 100;
      notes.push(
        `${mode}: ${token} moved from ${rgbToHex(from)} to ${rgbToHex(to)} (${before.toFixed(2)}:1 to ${after.toFixed(2)}:1 on background).`
      );
    }
    if (contrastRatio(tokens.primary, tokens.background) < TEXT_CONTRAST) {
      notes.push(`${mode}: primary works for buttons, but is under 4.5:1 as text or links.`);
    }
    if (deltaEOk(tokens.primary, tokens.destructive) < CHART_GAP) {
      notes.push(`${mode}: primary and destructive look alike, so add an icon or a label.`);
    }
  }
  return notes;
};
