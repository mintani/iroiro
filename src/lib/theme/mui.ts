import { clampOklchToGamut, ensureContrast, type Rgb, rgbToHex, rgbToOklch } from "@/lib/color";
import type { DarkMode } from "./css";
import { TEXT_CONTRAST, type ThemePair, type Tokens } from "./tokens";

/** Lightness between `main` and its `light` and `dark` shades. */
const SHADE_STEP = 0.08;

/** `cssVariables` for each way to switch to dark. The system setting is Material UI's default. */
const SELECTORS: Record<DarkMode, string> = {
  media: "true",
  class: "{ colorSchemeSelector: 'class' }",
  data: "{ colorSchemeSelector: '[data-theme=\"%s\"]' }",
};

const quote = (color: Rgb): string => `'${rgbToHex(color)}'`;

/** A palette color. Contained buttons turn `dark` on hover, so their label has to stay readable. */
const paletteColor = (name: string, main: Rgb, contrastText: Rgb): string[] => {
  const { l, c, h } = rgbToOklch(main);
  const light = clampOklchToGamut({ l: Math.min(0.97, l + SHADE_STEP), c, h });
  const dark = ensureContrast(
    clampOklchToGamut({ l: Math.max(0.1, l - SHADE_STEP), c, h }),
    contrastText,
    TEXT_CONTRAST
  );
  return [
    `${name}: {`,
    `  main: ${quote(main)},`,
    `  light: ${quote(light)},`,
    `  dark: ${quote(dark)},`,
    `  contrastText: ${quote(contrastText)},`,
    "},",
  ];
};

const palette = (tokens: Tokens): string[] => [
  ...paletteColor("primary", tokens.primary, tokens.primaryForeground),
  ...paletteColor("secondary", tokens.secondary, tokens.secondaryForeground),
  ...paletteColor("error", tokens.destructive, tokens.destructiveForeground),
  `background: { default: ${quote(tokens.background)}, paper: ${quote(tokens.card)} },`,
  `text: { primary: ${quote(tokens.foreground)}, secondary: ${quote(tokens.mutedForeground)} },`,
  `divider: ${quote(tokens.border)},`,
];

/** A `theme.ts` for Material UI, with both color schemes. */
export const renderMui = (pair: ThemePair, dark: DarkMode): string => {
  const scheme = (mode: "light" | "dark"): string[] => [
    `    ${mode}: {`,
    "      palette: {",
    ...palette(pair[mode].tokens).map((line) => `        ${line}`),
    "      },",
    "    },",
  ];
  return [
    "'use client';",
    "",
    "import { createTheme } from '@mui/material/styles';",
    "",
    "export const theme = createTheme({",
    `  cssVariables: ${SELECTORS[dark]},`,
    "  colorSchemes: {",
    ...scheme("light"),
    ...scheme("dark"),
    "  },",
    "});",
    "",
  ].join("\n");
};
