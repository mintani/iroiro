import { clampOklchToGamut, ensureContrast, type Rgb, rgbToHex, rgbToOklch } from "@/lib/color";
import { TEXT_CONTRAST, type ThemePair, type Tokens } from "./tokens";

/** Shades in a Mantine color. */
const SHADES = 10;

/** Shade that filled components use, and so the one that holds the exact color. */
const FILLED = 6;

const LIGHTEST = 0.97;
const WHITE: Rgb = [255, 255, 255];

/**
 * The fill Mantine gets for a color. Badges, checkboxes, chips and selected options put a fixed
 * white on the primary, so the fill is darkened until white is readable on it.
 */
export const mantineFill = (color: Rgb): Rgb => ensureContrast(color, WHITE, TEXT_CONTRAST);

/**
 * Ten shades around a fill, light to dark, with the fill itself at `FILLED`. Shade 9 is the text on
 * shades 1 and 2 in light mode, so it is kept readable there.
 */
export const mantineShades = (fill: Rgb): Rgb[] => {
  const { l, c, h } = rgbToOklch(fill);
  const at = (lightness: number, chroma: number) =>
    clampOklchToGamut({ l: lightness, c: chroma, h });

  const shades = Array.from({ length: SHADES }, (_unused, index) => {
    if (index === FILLED) return fill;
    if (index < FILLED) {
      const ratio = index / FILLED;
      return at(LIGHTEST + (l - LIGHTEST) * ratio, c * (0.2 + 0.8 * ratio));
    }
    return at(l * (1 - 0.09 * (index - FILLED)), c * (1 - 0.08 * (index - FILLED)));
  });
  shades[9] = ensureContrast(shades[9], shades[2], TEXT_CONTRAST);
  return shades;
};

/** Mantine's `dark` color, from text at 0 through borders and surfaces to the page at 7. */
const darkShades = (tokens: Tokens): Rgb[] => {
  const { l, c, h } = rgbToOklch(tokens.background);
  const below = (offset: number) => clampOklchToGamut({ l: Math.max(0, l - offset), c, h });
  const text = rgbToOklch(tokens.foreground);
  return [
    tokens.foreground,
    clampOklchToGamut({ ...text, l: text.l - 0.1 }),
    tokens.mutedForeground,
    tokens.input,
    tokens.border,
    tokens.muted,
    tokens.card,
    tokens.background,
    below(0.03),
    below(0.06),
  ];
};

const quote = (color: Rgb): string => `'${rgbToHex(color)}'`;

const tuple = (name: string, colors: Rgb[]): string[] => [
  `    ${name}: [`,
  `      ${colors.slice(0, 5).map(quote).join(", ")},`,
  `      ${colors.slice(5).map(quote).join(", ")},`,
  "    ],",
];

/** The variables Mantine would otherwise take from its own grays, white and red. */
const variables = (tokens: Tokens): string[] =>
  (
    [
      ["body", tokens.background],
      ["text", tokens.foreground],
      ["dimmed", tokens.mutedForeground],
      ["placeholder", tokens.mutedForeground],
      ["anchor", tokens.primary],
      ["error", tokens.destructive],
      ["default", tokens.card],
      ["default-hover", tokens.muted],
      ["default-color", tokens.foreground],
      ["default-border", tokens.input],
    ] satisfies [string, Rgb][]
  ).map(([name, color]) => `    '--mantine-color-${name}': ${quote(color)},`);

/** A `theme.ts` for Mantine: the theme object and the variables that go with it. */
export const renderMantine = (pair: ThemePair): string => {
  const light = pair.light.tokens;
  const dark = pair.dark.tokens;
  const names = ["primary", "secondary", "accent"] as const;
  return [
    "'use client';",
    "",
    "import { createTheme, type CSSVariablesResolver, virtualColor } from '@mantine/core';",
    "",
    "export const theme = createTheme({",
    "  primaryColor: 'primary',",
    `  primaryShade: ${FILLED},`,
    "  colors: {",
    ...names.flatMap((name) => [
      `    ${name}: virtualColor({ name: '${name}', light: '${name}Light', dark: '${name}Dark' }),`,
      ...tuple(`${name}Light`, mantineShades(mantineFill(light[name]))),
      ...tuple(`${name}Dark`, mantineShades(mantineFill(dark[name]))),
    ]),
    ...tuple("dark", darkShades(dark)),
    "  },",
    "});",
    "",
    "export const cssVariablesResolver: CSSVariablesResolver = () => ({",
    "  variables: {},",
    "  light: {",
    ...variables(light),
    "  },",
    "  dark: {",
    ...variables(dark),
    "  },",
    "});",
    "",
  ].join("\n");
};
