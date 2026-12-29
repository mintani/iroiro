import { type ColorFormat, extractPalette, samplePixels } from "@/lib/color";
import { MAX_EDGE } from "@/lib/image/load-image";
import { decodeImage, shrink } from "@/skill/decode";
import {
  buildThemes,
  type FileFormat,
  FORMATS,
  renderFile,
  renderReport,
} from "@/skill/theme-files";
import { readFile, writeFile } from "node:fs/promises";
import { parseArgs } from "node:util";

const USAGE = `Usage: node iroiro.mjs <image> [options]

Reads a PNG, JPEG or WebP and writes a light and dark UI theme.

  --colors <2-12>             colors to look for (default 6)
  --format <name>             css, tailwind, scss or json (default css)
  --notation <hex|oklch>      color notation for css and tailwind (default hex)
  --primary-contrast <1-7>    lowest primary to background ratio (default 3, 4.5 for links)
  --out <file>                write to a file instead of stdout; replaces an existing file
  --help                      show this text

The palette and the contrast report go to stderr.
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

const isFormat = (value: string): value is FileFormat =>
  (FORMATS as readonly string[]).includes(value);

const isNotation = (value: string): value is ColorFormat => value === "hex" || value === "oklch";

const readArgs = () => {
  try {
    return parseArgs({
      allowPositionals: true,
      options: {
        colors: { type: "string", default: "6" },
        format: { type: "string", default: "css" },
        notation: { type: "string", default: "hex" },
        "primary-contrast": { type: "string", default: "3" },
        out: { type: "string" },
        help: { type: "boolean", default: false },
      },
    });
  } catch (error) {
    throw new UsageError(error instanceof Error ? error.message : String(error));
  }
};

const main = async (): Promise<void> => {
  const { values, positionals } = readArgs();
  if (values.help) {
    process.stdout.write(USAGE);
    return;
  }

  const { format, notation, out } = values;
  if (positionals.length !== 1) throw new UsageError("Pass exactly one image file.");
  const colors = readNumber("colors", values.colors, 2, 12);
  if (!Number.isInteger(colors)) throw new UsageError("--colors must be a whole number.");
  const primaryContrast = readNumber("primary-contrast", values["primary-contrast"], 1, 7);
  if (!isFormat(format)) throw new UsageError(`--format must be one of ${FORMATS.join(", ")}.`);
  if (!isNotation(notation)) throw new UsageError("--notation must be hex or oklch.");

  const image = await decodeImage(await readFile(positionals[0]), () =>
    readFile(new URL("./webp_dec.wasm", import.meta.url))
  );
  const palette = extractPalette(samplePixels(shrink(image, MAX_EDGE)), { k: colors });
  if (palette.length === 0) throw new Error("That image has no opaque pixels to read.");

  const themes = buildThemes(palette, primaryContrast);
  const text = renderFile(format, themes, palette, notation);
  if (out) await writeFile(out, text);
  else process.stdout.write(text);
  process.stderr.write(renderReport(palette, themes));
  if (out) process.stderr.write(`\nwrote ${out}\n`);
};

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : String(error);
  process.stderr.write(`error: ${message}\n`);
  if (error instanceof UsageError) process.stderr.write(`\n${USAGE}`);
  process.exitCode = error instanceof UsageError ? 2 : 1;
});
