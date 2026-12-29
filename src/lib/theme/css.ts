import { formatOklch, type Rgb, rgbToHex, type Theme } from "@/lib/color";
import type { Mode, ThemePair, Tokens } from "./tokens";

/** How a color is written into a stylesheet. */
export type ColorFormat = "hex" | "oklch";

/** What switches the page to dark: the system setting, a class or a data attribute. */
export type DarkMode = "media" | "class" | "data";

/** What a renderer may vary. */
export type RenderOptions = { dark: DarkMode; notation: ColorFormat };

/** The eleven slots of the suggested theme with their CSS names, in the order they are shown. */
export const SLOTS: [keyof Theme, string][] = [
  ["background", "background"],
  ["foreground", "foreground"],
  ["primary", "primary"],
  ["primaryForeground", "primary-foreground"],
  ["secondary", "secondary"],
  ["secondaryForeground", "secondary-foreground"],
  ["accent", "accent"],
  ["accentForeground", "accent-foreground"],
  ["muted", "muted"],
  ["mutedForeground", "muted-foreground"],
  ["border", "border"],
];

/** Named colors of one mode, in the order they are written. */
export type NamedColors = [name: string, color: Rgb][];

/** The tokens for projects without a component library. */
export const coreColors = (tokens: Tokens): NamedColors => [
  ...SLOTS.map(([slot, name]): [string, Rgb] => [name, tokens[slot]]),
  ["card", tokens.card],
  ["card-foreground", tokens.cardForeground],
  ["destructive", tokens.destructive],
  ["destructive-foreground", tokens.destructiveForeground],
  ["input", tokens.input],
  ["ring", tokens.ring],
];

const indent = (text: string): string => text.replace(/^(?=.)/gm, "  ");

/** A block with one line per entry. */
export const block = (head: string, lines: string[]): string =>
  `${head} {\n${lines.map((line) => `  ${line}`).join("\n")}\n}`;

/** One custom property per color. */
export const declarations = (colors: NamedColors, notation: ColorFormat): string[] =>
  colors.map(
    ([name, color]) => `--${name}: ${notation === "oklch" ? formatOklch(color) : rgbToHex(color)};`
  );

/** Wraps the dark declarations in whatever switches the page to dark. */
const darkBlock = (dark: DarkMode, lines: string[]): string => {
  if (dark === "class") return block(".dark", lines);
  if (dark === "data") return block('[data-theme="dark"]', lines);
  return `@media (prefers-color-scheme: dark) {\n${indent(block(":root", lines))}\n}`;
};

const modeLines = (pair: ThemePair, mode: Mode, notation: ColorFormat): string[] => [
  // Tells the browser to draw scrollbars and native controls in the same mode.
  `color-scheme: ${mode};`,
  ...declarations(coreColors(pair[mode].tokens), notation),
];

/** Custom properties for plain CSS and CSS Modules. */
export const renderCss = (pair: ThemePair, { dark, notation }: RenderOptions): string =>
  `${block(":root", modeLines(pair, "light", notation))}\n\n${darkBlock(
    dark,
    modeLines(pair, "dark", notation)
  )}\n`;

/** The `dark:` variant that matches each switch. Tailwind follows the system on its own. */
const TAILWIND_VARIANTS: Record<DarkMode, string> = {
  media: "",
  class: "@custom-variant dark (&:where(.dark, .dark *));\n\n",
  data: "@custom-variant dark (&:where([data-theme=dark], [data-theme=dark] *));\n\n",
};

/** Custom properties plus the Tailwind v4 mapping that turns them into color utilities. */
export const renderTailwind = (pair: ThemePair, options: RenderOptions): string => {
  const mapping = coreColors(pair.light.tokens).map(([name]) => `--color-${name}: var(--${name});`);
  return `${TAILWIND_VARIANTS[options.dark]}${renderCss(pair, options)}\n${block(
    "@theme inline",
    mapping
  )}\n`;
};
