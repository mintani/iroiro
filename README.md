# iroiro

[![License](https://img.shields.io/github/license/mintani/iroiro)](LICENSE)

Drop an image, take its colors. Get a palette, a UI theme with readable text, and the CSS to use it.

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

This installs the [`iroiro` skill](skills/iroiro/SKILL.md) for Claude Code, Codex, Cursor and [other agents that support skills](https://agentskills.io). Then ask for a theme:

> Make a light and dark theme from `hero.jpg` for this site.

The skill is one command that needs only Node.js 20 or later. It reads PNG, JPEG and WebP, and writes both modes into one CSS, Tailwind v4, SCSS or JSON file. It also raises `primary` to at least 3:1 against `background`, and reports every pair that stays low.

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

<table>
  <tr>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/theme-dark.png">
        <img src="docs/theme.png" alt="The suggested theme: eleven named color tokens, a contrast ratio and WCAG grade for each text pair, and a small preview card painted with the tokens" width="100%">
      </picture>
      <p><b>A theme, light or dark</b></p>
      <p>Eleven tokens built from the whole palette. Each text color reaches at least 4.5:1 (WCAG AA) on its own surface. <b>Preview theme on this page</b> paints iroiro itself with them.</p>
    </td>
    <td width="50%" valign="top">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcset="docs/export-dark.png">
        <img src="docs/export.png" alt="The export panel: tabs for CSS, Tailwind, SCSS, JSON and Hex, a hex or oklch switch, the generated CSS variables, and copy and download buttons" width="100%">
      </picture>
      <p><b>Five exports</b></p>
      <p>CSS variables (hex or oklch), a Tailwind v4 <code>@theme</code> block, SCSS variables, JSON and a plain hex list. Copy or download.</p>
    </td>
  </tr>
</table>

- **Palette.** 2 to 12 colors, each with its share of the image. Near-identical colors are merged, so you may get fewer than you asked for.
- **Harmonies and a 50 to 950 scale**, built from the base color. Click a swatch in the palette to copy its hex and make it the base.
- **Text on color.** Black or white for every palette color, with the ratio it reaches.

Two things to know before you paste an export from the app:

- It holds one mode, the one on screen. Switch between **Light** and **Dark** to get the other; both are written to `:root`.
- Only text on its own surface is checked. `primary` or `border` against `background` can be low contrast, so check those yourself if you use them for text or thin lines.

## How it works

<p>
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/pipeline-dark.png">
  <img src="docs/pipeline.png" alt="Pipeline diagram: an image is dropped into the browser, decoded and sampled at up to 512 px, clustered into a palette with k-means in CIELAB, turned into a light or dark theme, and exported as CSS, SCSS, JSON or hex. The palette also goes straight to the export, and its base color drives the harmonies and scale. Cloudflare Workers only serves the static page" width="100%">
</picture>
</p>

The app is a single static page built with Next.js 16, React 19, Tailwind CSS 4 and shadcn/ui.

The color math lives in [`src/lib/color`](src/lib/color): color space conversions, gamut mapping, WCAG contrast, k-means extraction, harmonies, theme suggestion and the exporters. It has no dependencies and no DOM or React imports, so it also runs outside the browser once you have RGBA pixels:

```ts
import { extractPalette, suggestTheme, toCssVariables } from "@/lib/color";

const palette = extractPalette(rgba, { k: 6 });
const css = toCssVariables(suggestTheme(palette, "dark"), { selector: ".dark" });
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

The skill's command in `skills/iroiro/scripts` is bundled from `src/skill` and `src/lib/color`. Run `bun run build:skill` after changing either; a test fails when the bundle is out of date.

lefthook lints and formats staged files on commit, and runs `check` and `typecheck` on push.

## Deploy

iroiro is set up for Cloudflare Workers with [OpenNext](https://opennext.js.org/cloudflare) and [Alchemy](https://alchemy.run). [docs/deploy.md](docs/deploy.md) covers accounts, local preview, custom domains, GitHub Actions and teardown.

## License

MIT, see [LICENSE](LICENSE). The Cloudflare logo in the diagram is a trademark of its owner. The diagram was made with [stack-diagram](https://github.com/caru-ini/stack-diagram); its other icons are from [Lucide](https://lucide.dev) (ISC).
