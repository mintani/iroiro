---
name: iroiro
description: "Create a light and dark UI color theme from an image: extracts the dominant colors, assigns them to semantic tokens (background, primary, accent...), checks WCAG contrast, and writes CSS variables, a Tailwind v4 theme, SCSS or JSON. Use this skill whenever the user wants colors, a palette, a theme or design tokens taken from a photo, screenshot, logo or artwork, or asks to match a site or app to a picture, in any language, even if they only say 'use the colors of this image'. Not for editing the image itself."
license: MIT (see LICENSE); bundled decoders are listed in THIRD_PARTY_LICENSES
compatibility: Node.js 20+; no install step and no network access
---

# iroiro

Do not pick colors by looking at the image. Run the command: it measures them, and the same image always gives the same theme.

## Run

`<skill>` is the folder that holds this file.

```bash
node <skill>/scripts/iroiro.mjs photo.jpg --format css --out theme.css
```

| Option | Values | Default |
| --- | --- | --- |
| `--colors` | 2 to 12 colors to look for; near-identical ones are merged | 6 |
| `--format` | `css`, `tailwind` (v4), `scss`, `json` | `css` |
| `--notation` | `hex`, `oklch` (css and tailwind only) | `hex` |
| `--primary-contrast` | lowest `primary` to `background` ratio, 1 to 7 | 3 |
| `--out` | file to write; an existing file is replaced | stdout |

It reads PNG, JPEG and WebP. Convert anything else first, and convert CMYK JPEGs to RGB, because their colors come out too vivid. The palette and the contrast report go to stderr.

Never point `--out` at a stylesheet the user already has. Write a new file, or print to stdout and merge the tokens by hand.

## Pick the options

- Match the project: `tailwind` when it uses Tailwind v4, `scss` when it has Sass files, `json` when you need the values in code, otherwise `css`.
- Use `--primary-contrast 4.5` when `primary` colors links or text.
- If the palette misses a color the user cares about, raise `--colors`.

## Use the result

- Every file holds 11 tokens for both modes. CSS and Tailwind put light in `:root` and dark in `.dark`. If the project follows the system setting instead, move the `.dark` values into `@media (prefers-color-scheme: dark) { :root { ... } }`.
- Tailwind: if the project uses `dark:` utilities with a `.dark` class, it also needs `@custom-variant dark (&:is(.dark *));`.
- SCSS: light is `$primary`, dark is `$dark-primary`.
- shadcn/ui has more tokens than these (`card`, `popover`, `input`, `ring`, `destructive`...). Keep the project's own, or derive them from these and say so.

## Read the report

- `ok` and `LOW` compare each pair with the ratio it needs: 4.5:1 for text, 3:1 for a filled color on the background.
- `primary` is fixed for you, and the report shows the color it had before.
- `secondary` and `accent` are only reported. When one is `LOW`, its shape is hard to see on the background: outline it with `muted-foreground`. The `border` token is too faint for this.
- `accent` is computed from `primary`, so it may not appear in the image.

Tell the user the palette, which color became `primary`, whether it was changed, and any `LOW` pair.
