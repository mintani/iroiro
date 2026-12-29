import { block, type ColorFormat, declarations, type NamedColors } from "./css";
import type { ThemePair, Tokens } from "./tokens";

/**
 * The color tokens of shadcn/ui, in the order of its default theme. There, `secondary` and `accent`
 * are quiet surfaces for low emphasis buttons and hovered rows, so they get the soft tints.
 */
export const shadcnColors = (tokens: Tokens): NamedColors => [
  ["background", tokens.background],
  ["foreground", tokens.foreground],
  ["card", tokens.card],
  ["card-foreground", tokens.cardForeground],
  ["popover", tokens.popover],
  ["popover-foreground", tokens.popoverForeground],
  ["primary", tokens.primary],
  ["primary-foreground", tokens.primaryForeground],
  ["secondary", tokens.secondarySoft],
  ["secondary-foreground", tokens.secondarySoftForeground],
  ["muted", tokens.muted],
  ["muted-foreground", tokens.mutedForeground],
  ["accent", tokens.primarySoft],
  ["accent-foreground", tokens.primarySoftForeground],
  ["destructive", tokens.destructive],
  ["border", tokens.border],
  ["input", tokens.input],
  ["ring", tokens.ring],
  ...tokens.charts.map((color, index): NamedColors[number] => [`chart-${index + 1}`, color]),
  ["sidebar", tokens.sidebar],
  ["sidebar-foreground", tokens.foreground],
  ["sidebar-primary", tokens.primary],
  ["sidebar-primary-foreground", tokens.primaryForeground],
  ["sidebar-accent", tokens.primarySoft],
  ["sidebar-accent-foreground", tokens.primarySoftForeground],
  ["sidebar-border", tokens.border],
  ["sidebar-ring", tokens.ring],
];

/** The `:root` and `.dark` blocks of a shadcn/ui `globals.css`. */
export const renderShadcn = (pair: ThemePair, notation: ColorFormat): string =>
  `${block(":root", declarations(shadcnColors(pair.light.tokens), notation))}\n\n${block(
    ".dark",
    declarations(shadcnColors(pair.dark.tokens), notation)
  )}\n`;
