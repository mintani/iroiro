import type { PixelSource } from "@/lib/color";
import { decode as decodeJpeg } from "jpeg-js";
import { PNG } from "pngjs";
import decodeWebp, { init as initWebp } from "@jsquash/webp/decode.js";

/** Memory jpeg-js may use, which leaves room for a 50 megapixel photo. */
const JPEG_MEMORY_MB = 2048;

/** Image formats the skill reads. */
export type ImageKind = "png" | "jpeg" | "webp";

/** Tells the format from the leading bytes, so a wrong file extension does not matter. */
export const detectKind = (bytes: Uint8Array): ImageKind | null => {
  const ascii = (start: number, end: number) => String.fromCharCode(...bytes.subarray(start, end));
  if (bytes[0] === 0x89 && ascii(1, 4) === "PNG") return "png";
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "jpeg";
  if (ascii(0, 4) === "RIFF" && ascii(8, 12) === "WEBP") return "webp";
  return null;
};

/** Decodes a PNG, JPEG or WebP file to RGBA. `loadWebpWasm` is only called for WebP. */
export const decodeImage = async (
  bytes: Uint8Array,
  loadWebpWasm: () => Promise<Uint8Array>
): Promise<PixelSource> => {
  const kind = detectKind(bytes);
  if (!kind) throw new Error("Unsupported image. Convert it to PNG, JPEG or WebP first.");

  if (kind === "png") {
    const { data, width, height } = PNG.sync.read(Buffer.from(bytes));
    return { data: new Uint8ClampedArray(data), width, height };
  }
  if (kind === "jpeg") {
    const { data, width, height } = decodeJpeg(bytes, {
      useTArray: true,
      maxMemoryUsageInMB: JPEG_MEMORY_MB,
    });
    return { data: new Uint8ClampedArray(data), width, height };
  }

  await initWebp(await WebAssembly.compile(new Uint8Array(await loadWebpWasm())));
  // A copy, because the decoder wants a plain ArrayBuffer and a file read may be a view on a pool.
  return decodeWebp(new Uint8Array(bytes).buffer);
};

/**
 * Shrinks an image so its long side fits `maxEdge`, averaging the pixels each output pixel covers.
 * Colors are weighted by alpha, so transparent pixels never tint their neighbours.
 */
export const shrink = (image: PixelSource, maxEdge: number): PixelSource => {
  const longest = Math.max(image.width, image.height);
  if (longest <= maxEdge) return image;

  const width = Math.max(1, Math.round((image.width * maxEdge) / longest));
  const height = Math.max(1, Math.round((image.height * maxEdge) / longest));
  const data = new Uint8ClampedArray(width * height * 4);

  for (let y = 0; y < height; y++) {
    const top = Math.floor((y * image.height) / height);
    const bottom = Math.max(top + 1, Math.floor(((y + 1) * image.height) / height));
    for (let x = 0; x < width; x++) {
      const left = Math.floor((x * image.width) / width);
      const right = Math.max(left + 1, Math.floor(((x + 1) * image.width) / width));
      let r = 0;
      let g = 0;
      let b = 0;
      let alpha = 0;
      for (let sourceY = top; sourceY < bottom; sourceY++) {
        for (let sourceX = left; sourceX < right; sourceX++) {
          const source = (sourceY * image.width + sourceX) * 4;
          const weight = image.data[source + 3];
          r += image.data[source] * weight;
          g += image.data[source + 1] * weight;
          b += image.data[source + 2] * weight;
          alpha += weight;
        }
      }
      if (alpha === 0) continue;
      const target = (y * width + x) * 4;
      data[target] = r / alpha;
      data[target + 1] = g / alpha;
      data[target + 2] = b / alpha;
      data[target + 3] = alpha / ((bottom - top) * (right - left));
    }
  }
  return { data, width, height };
};
