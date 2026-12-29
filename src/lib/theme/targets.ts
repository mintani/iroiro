import type { PaletteEntry } from "@/lib/color";
import {
  type ColorFormat,
  type DarkMode,
  renderCss,
  type RenderOptions,
  renderTailwind,
} from "./css";
import { renderHex, renderJson, renderScss } from "./data";
import { renderMantine } from "./mantine";
import { renderMui } from "./mui";
import { renderShadcn } from "./shadcn";
import { CONTROL_CONTRAST, TEXT_CONTRAST, type ThemePair } from "./tokens";

/** What the theme is written for. */
export const TARGET_IDS = [
  "css",
  "shadcn",
  "tailwind",
  "mui",
  "mantine",
  "scss",
  "json",
  "hex",
] as const;
export type TargetId = (typeof TARGET_IDS)[number];

/** A short sample that shows how to use the file. */
export type Usage = { title: string; text: string };

/** Everything the app and the skill need to know about a target. */
export type Target = {
  label: string;
  fileName: string;
  mediaType: string;
  /** Where the file goes, as a full sentence. */
  place: string;
  /** What the target does to the colors on top of the shared rules. */
  note?: string;
  /** Ratio the primary, secondary and accent have to reach against every surface. */
  contrast: number;
  /** Ways to switch to dark the file can be written for. Empty when the target decides. */
  darkModes: readonly DarkMode[];
  notations: readonly ColorFormat[];
  render: (pair: ThemePair, palette: PaletteEntry[], options: RenderOptions) => string;
  usage: (options: RenderOptions) => Usage | null;
};

const ALL_DARK_MODES: readonly DarkMode[] = ["media", "class", "data"];
const ALL_NOTATIONS: readonly ColorFormat[] = ["hex", "oklch"];
const HEX_ONLY: readonly ColorFormat[] = ["hex"];

const CSS_MODULE = `.button {
  border: 1px solid transparent;
  background: var(--primary);
  color: var(--primary-foreground);
}

.button:focus-visible {
  outline: 2px solid var(--ring);
  outline-offset: 2px;
}

.card {
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--card-foreground);
}
`;

const SHADCN_USAGE = `<Card>
  <CardContent className="text-muted-foreground">
    <Button>Save</Button>
    <Button variant="destructive">Delete</Button>
  </CardContent>
</Card>
`;

const TAILWIND_USAGE = `<div class="border border-border bg-card text-card-foreground">
  <p class="text-muted-foreground">Unsaved changes</p>
  <button class="bg-primary text-primary-foreground focus-visible:outline-ring">Save</button>
</div>
`;

/** Material UI needs a script before the page paints, unless it follows the system setting. */
const MUI_SCRIPT: Record<DarkMode, string> = {
  media: "",
  class: `
// Server rendered: put this first inside <body>, and suppressHydrationWarning on <html>.
import InitColorSchemeScript from '@mui/material/InitColorSchemeScript';

<InitColorSchemeScript attribute="class" />;
`,
  data: `
// Server rendered: put this first inside <body>, and suppressHydrationWarning on <html>.
import InitColorSchemeScript from '@mui/material/InitColorSchemeScript';

<InitColorSchemeScript attribute="data-theme" />;
`,
};

const MUI_USAGE = `import CssBaseline from '@mui/material/CssBaseline';
import { ThemeProvider } from '@mui/material/styles';
import { theme } from './theme';

<ThemeProvider theme={theme}>
  <CssBaseline />
  <App />
</ThemeProvider>;
`;

const MANTINE_USAGE = `import '@mantine/core/styles.css';
import { MantineProvider } from '@mantine/core';
import { cssVariablesResolver, theme } from './theme';

<MantineProvider
  theme={theme}
  cssVariablesResolver={cssVariablesResolver}
  defaultColorScheme="auto"
>
  <App />
</MantineProvider>;

// Server rendered: add <ColorSchemeScript defaultColorScheme="auto" /> to <head>
// and spread mantineHtmlProps on <html>.
`;

const SCSS_USAGE = `@use "theme";

.button {
  background: theme.$primary;
  color: theme.$primary-foreground;

  @media (prefers-color-scheme: dark) {
    background: theme.$dark-primary;
    color: theme.$dark-primary-foreground;
  }
}
`;

/** The targets, in the order they are offered. */
export const TARGETS: Record<TargetId, Target> = {
  css: {
    label: "CSS / CSS Modules",
    fileName: "theme.css",
    mediaType: "text/css",
    place: "Save as theme.css and import it once, in your root layout or entry file.",
    contrast: CONTROL_CONTRAST,
    darkModes: ALL_DARK_MODES,
    notations: ALL_NOTATIONS,
    render: (pair, _palette, options) => renderCss(pair, options),
    usage: () => ({ title: "button.module.css", text: CSS_MODULE }),
  },
  shadcn: {
    label: "shadcn/ui",
    fileName: "shadcn-theme.css",
    mediaType: "text/css",
    place:
      "Paste at the end of the CSS file named in components.json, often app/globals.css. The later blocks win, and your --radius stays.",
    note: "shadcn/ui uses secondary and accent for quiet surfaces, so they get soft tints of your colors.",
    contrast: CONTROL_CONTRAST,
    darkModes: [],
    notations: ALL_NOTATIONS,
    render: (pair, _palette, { notation }) => renderShadcn(pair, notation),
    usage: () => ({ title: "Any component", text: SHADCN_USAGE }),
  },
  tailwind: {
    label: "Tailwind v4",
    fileName: "tailwind-theme.css",
    mediaType: "text/css",
    place: 'Paste below @import "tailwindcss" in your main CSS file.',
    contrast: CONTROL_CONTRAST,
    darkModes: ALL_DARK_MODES,
    notations: ALL_NOTATIONS,
    render: (pair, _palette, options) => renderTailwind(pair, options),
    usage: () => ({ title: "Any markup", text: TAILWIND_USAGE }),
  },
  mui: {
    label: "MUI",
    fileName: "theme.ts",
    mediaType: "text/typescript",
    place: "Save as src/theme.ts and pass it to ThemeProvider.",
    contrast: TEXT_CONTRAST,
    darkModes: ALL_DARK_MODES,
    notations: HEX_ONLY,
    render: (pair, _palette, { dark }) => renderMui(pair, dark),
    usage: ({ dark }) => ({ title: "Root component", text: `${MUI_USAGE}${MUI_SCRIPT[dark]}` }),
  },
  mantine: {
    label: "Mantine",
    fileName: "theme.ts",
    mediaType: "text/typescript",
    place: "Save as src/theme.ts and pass both exports to MantineProvider.",
    note: "Mantine puts white labels on filled components, so fills are darkened until white is readable.",
    contrast: TEXT_CONTRAST,
    darkModes: [],
    notations: HEX_ONLY,
    render: (pair) => renderMantine(pair),
    usage: () => ({ title: "Root component", text: MANTINE_USAGE }),
  },
  scss: {
    label: "SCSS",
    fileName: "_theme.scss",
    mediaType: "text/x-scss",
    place: "Save as _theme.scss next to your styles and load it with @use.",
    contrast: CONTROL_CONTRAST,
    darkModes: [],
    notations: HEX_ONLY,
    render: (pair) => renderScss(pair),
    usage: () => ({ title: "button.scss", text: SCSS_USAGE }),
  },
  json: {
    label: "JSON",
    fileName: "theme.tokens.json",
    mediaType: "application/json",
    place: "Design Tokens format, for Style Dictionary and other tools that read it.",
    contrast: CONTROL_CONTRAST,
    darkModes: [],
    notations: HEX_ONLY,
    render: (pair, palette) => renderJson(pair, palette),
    usage: () => null,
  },
  hex: {
    label: "Hex",
    fileName: "palette.txt",
    mediaType: "text/plain",
    place: "The extracted colors, one per line, without a theme.",
    contrast: CONTROL_CONTRAST,
    darkModes: [],
    notations: HEX_ONLY,
    render: (_pair, palette) => renderHex(palette),
    usage: () => null,
  },
};
