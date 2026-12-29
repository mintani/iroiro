---
name: theme-colors
description: "Decide the theme colors of a UI and write them for the stack in use: CSS variables for plain CSS or CSS Modules, shadcn/ui, Tailwind v4, MUI (Material UI), Mantine, SCSS or design tokens JSON, always with light and dark and checked WCAG contrast. Starts from an image (photo, screenshot, logo, artwork) or from one or more brand colors. Use this skill whenever the user asks for a color scheme, theme, palette, brand colors or dark mode colors for an app or site, wants a UI to match a picture, or wants an existing theme recolored, in any language, even if they only say 'make it look like this image' or 'our color is #dd623e'. Not for editing images."
license: MIT (see LICENSE); bundled decoders are listed in THIRD_PARTY_LICENSES
compatibility: Node.js 20+; no install step and no network access
---

# theme-colors

Do not invent the colors yourself. Run the command: it measures the image, fills in every token the stack needs, and keeps text readable. The same input always gives the same theme.

## 1. Find the stack

Look at `package.json` and the config files, and take the first row that matches.

| In the project | `--target` | Where it goes |
| --- | --- | --- |
| `components.json` | `shadcn` | The CSS file under `tailwind.css` in `components.json` |
| `@mui/material` | `mui` | `src/theme.ts`, passed to `ThemeProvider` |
| `@mantine/core` | `mantine` | `src/theme.ts`, passed to `MantineProvider` |
| `tailwindcss` 4 | `tailwind` | The CSS file with `@import "tailwindcss"` |
| `*.module.css` or plain CSS | `css` | A new `theme.css`, imported once at the root |
| `*.scss` | `scss` | A new `_theme.scss`, loaded with `@use` |
| Style Dictionary or another token pipeline | `json` | Its source folder |

Tailwind 3 has no `@theme`: use `css` and map the variables in `tailwind.config`. MUI before v6 and Mantine before v7.8 do not take these files.

## 2. Run

`<skill>` is the folder that holds this file.

```bash
node <skill>/scripts/theme-colors.mjs photo.jpg --target shadcn
node <skill>/scripts/theme-colors.mjs --color "#dd623e" --color "#234267" --target mui --out src/theme.ts
```

Pass an image or colors, not both. With colors, the first one is the primary.

| Option | Values | Default |
| --- | --- | --- |
| `--colors` | 2 to 12 colors to look for in an image | 6 |
| `--dark` | `media` (system setting), `class` (`.dark`), `data` (`[data-theme="dark"]`); css, tailwind and mui only | `media` |
| `--notation` | `hex`, `oklch`; css, tailwind and shadcn only | `hex` |
| `--contrast` | lowest ratio of primary, secondary and accent to the page, 1 to 7 | 3, or 4.5 for mui and mantine |
| `--out` | new file to write; an existing one is refused unless `--force` | stdout |

- Match `--dark` to how the project already switches. Look for `.dark`, `data-theme`, `@custom-variant dark` or a theme toggle.
- Use `--contrast 4.5` when links or text use the primary color.
- From an image, the primary is a saturated color that also covers a lot of it, so a blue sky can win over a red bridge. If people would name another color, run again with colors from the `palette:` line, that one first: `--color "#9b5746" --color "#96b9d8"`.
- Images: PNG, JPEG or WebP. Convert anything else, and convert CMYK JPEGs to RGB.

The file goes to stdout. The palette, the place, a usage sample and the contrast report go to stderr, so read both.

## 3. Add it without losing anything

- **A theme file does not exist:** use `--out`, then wire it up as the usage sample shows.
- **CSS that exists (shadcn, tailwind, css):** append the output at the end of the file. Later blocks win, so old values stay as they were and `--radius`, fonts and custom tokens keep working. For Tailwind, skip a `@custom-variant dark` the file already has.
- **A `theme.ts` that exists (mui, mantine):** print to stdout and merge by hand. Add `cssVariables` and `colorSchemes`, or `colors`, `primaryColor`, `primaryShade` and the resolver, and leave `typography`, `components` and everything else alone. In MUI, move the colors of an old top level `palette` into `colorSchemes`, because `palette` overrides it.
- Never pass `--force` on a file you did not create.

## 4. Check and report

- `LOW` lines are pairs under their ratio: 4.5:1 for text, 3:1 for fills, inputs and focus rings. They only appear with a low `--contrast`.
- `moved` lines are colors that were changed to be readable. `border` is a divider and is not checked.
- shadcn/ui: `secondary` and `accent` are quiet hover surfaces there, so they are soft tints, not the image colors.
- `accent` is computed from the primary, so it may not appear in the image.
- Run the project's build or type check, and look at the page in light and dark.

Tell the user the primary, what was moved and why, which file changed, and anything left to wire up.
