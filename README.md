# iroiro

[![License](https://img.shields.io/github/license/mintani/iroiro)](LICENSE)

Turn any image into a light and dark theme for your stack: CSS Modules, shadcn/ui, Tailwind v4, MUI or Mantine.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/hero-dark.png">
  <img src="docs/hero.png" alt="iroiro with its sample image open: the image on the left, a slider set to 6 colors on the right, and below them a proportional color bar and six swatch cards with hex, rgb, hsl and oklch values" width="100%">
</picture>
</p>

Everything happens in the browser. The image is never uploaded, and there is no account, database or API.

## Use it from your agent

```bash
npx skills add mintani/iroiro
```

This installs the [`theme-colors` skill](skills/theme-colors/SKILL.md) for Claude Code, Codex, Cursor and [other agents that support skills](https://agentskills.io). Then ask for a theme, from an image or from colors you already have:

> Make a theme from `hero.jpg` for this app.

> Our brand color is #dd623e. Set up light and dark for our MUI theme.

The agent finds your stack, runs one command and adds the file to your project. The command needs only Node.js 20 or later, reads PNG, JPEG and WebP, and writes the same files as the app.

## Run it

You need [Bun](https://bun.sh) 1.3 or later.

```bash
git clone https://github.com/mintani/iroiro
cd iroiro
bun install
bun dev
```

Open http://localhost:3000 and drop an image, paste one, or press **Try a sample**. PNG, JPEG, WebP, GIF and AVIF work, up to 20 MiB.

## What you get

Pick what you build with, then paste one file. Every file holds light and dark.

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/export-dark.png">
  <img src="docs/export.png" alt="The export panel: tabs for each stack with shadcn/ui selected, a sentence on where to paste, the generated CSS file with copy and download buttons, and the contrast report" width="100%">
</picture>
</p>

| Stack | File | What is in it |
| --- | --- | --- |
| CSS, CSS Modules | `theme.css` | Custom properties to use as `var(--primary)`. Dark follows the system, `.dark` or `[data-theme="dark"]` |
| shadcn/ui | `shadcn-theme.css` | Every official color token for `:root` and `.dark`, including charts and sidebar |
| Tailwind v4 | `tailwind-theme.css` | The same properties, mapped to utilities with `@theme inline` |
| MUI | `theme.ts` | `createTheme` with `colorSchemes` |
| Mantine | `theme.ts` | `createTheme` with ten shades per color, plus a CSS variables resolver |
| SCSS | `_theme.scss` | `$primary` and `$dark-primary` |
| JSON | `theme.tokens.json` | [Design Tokens](https://www.designtokens.org) format, for Style Dictionary and similar tools |
| Hex | `palette.txt` | The extracted colors |

The image gives the main colors. One set of rules fills in the rest, such as cards, inputs, focus rings and the destructive color:

- Text reaches at least 4.5:1 on its surface. Fills, inputs and focus rings reach at least 3:1 against the page.
- A color that falls short is moved in lightness, and the report says from what to what.
- MUI and Mantine also use the primary as text, so there it reaches 4.5:1. Turn on **Primary readable as text** to get the same elsewhere.
- `border` is a divider and is not checked.

You also get the palette with each color's share of the image, harmonies, a 50 to 950 scale, and a preview that paints the theme onto iroiro itself.

## How it works

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pipeline-dark.png">
  <img src="docs/pipeline.png" alt="Pipeline diagram: an image is dropped into the browser, decoded and sampled at up to 512 px, clustered into a palette with k-means in CIELAB, turned into a light and dark theme, and exported as one file per stack. The palette also goes straight to the export, and its base color drives the harmonies and scale. Cloudflare Workers only serves the static page" width="100%">
</picture>
</p>

The app is a single static page built with Next.js 16, React 19, Tailwind CSS 4 and shadcn/ui.

The color math is in [`src/lib/color`](src/lib/color), and the token rules and stacks are in [`src/lib/theme`](src/lib/theme). Neither has dependencies nor DOM or React imports, so the app and the skill share them:

```ts
import { extractPalette } from "@/lib/color";
import { buildThemePair, TARGETS } from "@/lib/theme";

const palette = extractPalette(rgba, { k: 6 });
const { contrast, render } = TARGETS.shadcn;
const css = render(buildThemePair(palette, { contrast }), palette, { dark: "class", notation: "oklch" });
```

## Development

| Script                | Description                   |
| --------------------- | ----------------------------- |
| `bun dev`             | Start the development server  |
| `bun run build`       | Build for production          |
| `bun run start`       | Serve the production build    |
| `bun run check`       | Lint with oxlint, check oxfmt |
| `bun run check:fix`   | Fix lint and formatting       |
| `bun run typecheck`   | Type check with tsgo          |
| `bun run test`        | Run the tests with vitest     |
| `bun run build:skill` | Rebuild the skill's command   |

The skill's command in `skills/theme-colors/scripts` is bundled from `src/skill` and `src/lib`. Run `bun run build:skill` after changing them; a test fails when the bundle is out of date.

lefthook lints and formats staged files on commit, and runs `check` and `typecheck` on push.

## Deploy

iroiro is set up for Cloudflare Workers with [OpenNext](https://opennext.js.org/cloudflare) and [Alchemy](https://alchemy.run). [docs/deploy.md](docs/deploy.md) covers accounts, local preview, custom domains, GitHub Actions and teardown.

## License

MIT, see [LICENSE](LICENSE). The Cloudflare logo in the diagram is a trademark of its owner. The diagram was made with [stack-diagram](https://github.com/caru-ini/stack-diagram); its other icons are from [Lucide](https://lucide.dev) (ISC). The app is set in [Geist](https://vercel.com/font) (SIL OFL 1.1).
