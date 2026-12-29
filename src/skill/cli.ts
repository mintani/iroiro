import { extractPalette, hexToRgb, type PaletteEntry, rgbToHex, samplePixels } from "@/lib/color";
import { MAX_EDGE } from "@/lib/image/load-image";
import {
  buildThemePair,
  checkTokens,
  type ColorFormat,
  type DarkMode,
  describePair,
  TARGET_IDS,
  type TargetId,
  TARGETS,
  type ThemePair,
} from "@/lib/theme";
import { decodeImage, shrink } from "@/skill/decode";
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const USAGE = `Usage: node theme-colors.mjs <image> [options]
       node theme-colors.mjs --color <hex> [--color <hex> ...] [options]

Decides the theme colors of a UI from a PNG, JPEG or WebP, or from colors you already have, and
writes a light and dark theme for the stack in use.

  --color <hex>               a color to build from; repeat it, the first one is the primary
  --colors <2-12>             colors to look for in an image (default 6)
  --target <name>             ${TARGET_IDS.join(", ")} (default css)
  --dark <media|class|data>   what switches to dark: the system setting, .dark or
                              [data-theme="dark"] (css, tailwind and mui, default media)
  --notation <hex|oklch>      color notation (css, tailwind and shadcn, default hex)
  --contrast <1-7>            lowest ratio of primary, secondary and accent to the page
                              (default 3; 4.5 for mui and mantine, which use them as text)
  --out <file>                write to a new file instead of stdout
  --force                     let --out replace a file that exists
  --help                      show this text

The palette, where to put the file, a usage sample and the contrast report go to stderr.
`;

/** A mistake in the arguments, reported with exit code 2. */
class UsageError extends Error {}

const readNumber = (name: string, value: string, low: number, high: number): number => {
  const number = Number(value);
  if (value.trim() === "" || !(number >= low && number <= high)) {
    throw new UsageError(`--${name} must be a number from ${low} to ${high}, got "${value}".`);
  }
  return number;
};

const isTarget = (value: string): value is TargetId =>
  (TARGET_IDS as readonly string[]).includes(value);
const isDark = (value: string): value is DarkMode => ["media", "class", "data"].includes(value);
const isNotation = (value: string): value is ColorFormat => value === "hex" || value === "oklch";

const readArgs = () => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        color: { type: "string", multiple: true, default: [] },
        colors: { type: "string", default: "6" },
        target: { type: "string", default: "css" },
        dark: { type: "string" },
        notation: { type: "string" },
        contrast: { type: "string" },
        out: { type: "string" },
        force: { type: "boolean", default: false },
        help: { type: "boolean", default: false },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
};

/** Turns `--color` values into a palette in which every color weighs the same. */
const paletteFromColors = (values: string[]): PaletteEntry[] => {
  const hexes = values.map((value) => {
    const color = hexToRgb(value);
    if (!color)
      throw new UsageError(`--color must be a hex color such as #dd623e, got "${value}".`);
    return rgbToHex(color);
  });
  const unique = [...new Set(hexes)];
  return unique.map((hex) => ({ color: hexToRgb(hex) ?? [0, 0, 0], share: 1 / unique.length }));
};

const paletteFromImage = async (path: string, count: number): Promise<PaletteEntry[]> => {
  const image = await decodeImage(await readFile(path), () =>
    readFile(new URL("./webp_dec.wasm", import.meta.url))
  );
  const palette = extractPalette(samplePixels(shrink(image, MAX_EDGE)), { k: count });
  if (palette.length === 0) throw new Error("That image has no opaque pixels to read.");
  return palette;
};

const renderReport = (palette: PaletteEntry[], pair: ThemePair, contrast: number): string => {
  const lines = [
    `palette: ${palette
      .map(({ color, share }) => `${rgbToHex(color)} ${(share * 100).toFixed(1)}%`)
      .join(", ")}`,
  ];
  for (const mode of ["light", "dark"] as const) {
    const { tokens } = pair[mode];
    const rows = checkTokens(tokens, contrast);
    const low = rows.filter(({ pass }) => !pass);
    lines.push(
      `${mode}: primary ${rgbToHex(tokens.primary)}, secondary ${rgbToHex(tokens.secondary)}, accent ${rgbToHex(tokens.accent)}, ${rows.length - low.length} of ${rows.length} contrast pairs pass`
    );
    for (const { front, back, ratio, target } of low) {
      lines.push(`${mode}: LOW ${front} on ${back} is ${ratio.toFixed(2)}:1, needs ${target}:1`);
    }
  }
  return [...lines, ...describePair(pair)].join("\n");
};

const main = async (): Promise<void> => {
  const { values, positionals } = readArgs();
  if (values.help) {
    process.stdout.write(USAGE);
    return;
  }

  if (positionals.length + (values.color.length > 0 ? 1 : 0) !== 1) {
    throw new UsageError("Pass one image file, or colors with --color.");
  }
  if (!isTarget(values.target)) {
    throw new UsageError(`--target must be one of ${TARGET_IDS.join(", ")}.`);
  }
  const target = TARGETS[values.target];
  const count = readNumber("colors", values.colors, 2, 12);
  if (!Number.isInteger(count)) throw new UsageError("--colors must be a whole number.");
  const contrast =
    values.contrast === undefined ? target.contrast : readNumber("contrast", values.contrast, 1, 7);

  const dark = values.dark ?? "media";
  if (!isDark(dark)) throw new UsageError("--dark must be media, class or data.");
  if (values.dark !== undefined && !target.darkModes.includes(dark)) {
    throw new UsageError(`--dark does not apply to ${values.target}.`);
  }
  const notation = values.notation ?? "hex";
  if (!isNotation(notation)) throw new UsageError("--notation must be hex or oklch.");
  if (!target.notations.includes(notation)) {
    throw new UsageError(`--notation ${notation} does not apply to ${values.target}.`);
  }

  const fromColors = values.color.length > 0;
  const palette = fromColors
    ? paletteFromColors(values.color)
    : await paletteFromImage(positionals[0], count);
  const pair = buildThemePair(palette, { contrast, primaryIndex: fromColors ? 0 : undefined });
  const options = { dark, notation };
  const text = target.render(pair, palette, options);

  if (values.out) {
    try {
      await writeFile(values.out, text, { flag: values.force ? "w" : "wx" });
    } catch (error) {
      if (error instanceof Error && "code" in error && error.code === "EEXIST") {
        throw new Error(`${values.out} exists. Merge by hand, or pass --force to replace it.`, {
          cause: error,
        });
      }
      throw error;
    }
  } else {
    process.stdout.write(text);
  }

  const usage = target.usage(options);
  process.stderr.write(
    [
      ...(values.out ? [`wrote ${values.out}`] : []),
      `place: ${target.place}`,
      ...(target.note ? [`note: ${target.note}`] : []),
      renderReport(palette, pair, contrast),
      ...(usage ? ["", `${usage.title}:`, "", usage.text] : [""]),
    ].join("\n")
  );
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`error: ${message}\n`);
  if (error instanceof UsageError) process.stderr.write(`\n${USAGE}`);
  process.exitCode = error instanceof UsageError ? 2 : 1;
});
