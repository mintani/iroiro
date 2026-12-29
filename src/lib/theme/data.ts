import { type PaletteEntry, type Rgb, rgbToHex } from "@/lib/color";
import { coreColors } from "./css";
import type { ThemePair } from "./tokens";

/** SCSS variables: the light theme under plain names, the dark one behind `dark-`. */
export const renderScss = (pair: ThemePair): string => {
  const lines = (mode: "light" | "dark", prefix: string) =>
    coreColors(pair[mode].tokens)
      .map(([name, color]) => `$${prefix}${name}: ${rgbToHex(color)};`)
      .join("\n");
  return `${lines("light", "")}\n\n${lines("dark", "dark-")}\n`;
};

/** A color value of the Design Tokens format, with the hex fallback most tools read. */
const tokenValue = (color: Rgb) => ({
  colorSpace: "srgb",
  components: color.map((channel) => Math.round((channel / 255) * 10000) / 10000),
  hex: rgbToHex(color),
});

/** Design Tokens (DTCG 2025.10) JSON with the palette and both modes as groups. */
export const renderJson = (pair: ThemePair, palette: PaletteEntry[]): string => {
  const mode = (name: "light" | "dark") => ({
    $type: "color",
    ...Object.fromEntries(
      coreColors(pair[name].tokens).map(([key, color]) => [key, { $value: tokenValue(color) }])
    ),
  });
  const colors = {
    $type: "color",
    ...Object.fromEntries(
      palette.map(({ color, share }, index) => [
        String(index + 1),
        { $value: tokenValue(color), $description: `${(share * 100).toFixed(1)}% of the palette` },
      ])
    ),
  };
  return `${JSON.stringify({ palette: colors, light: mode("light"), dark: mode("dark") }, null, 2)}\n`;
};

/** One hex color per line, in palette order. */
export const renderHex = (palette: PaletteEntry[]): string =>
  palette.map(({ color }) => `${rgbToHex(color)}\n`).join("");
