"use client";

import { rgbToHex } from "@/lib/color";
import { shadcnColors, type Tokens } from "@/lib/theme";
import { useEffect } from "react";

/**
 * Paints a theme onto the document root as inline custom properties, so the whole page previews it.
 * The page is built with shadcn/ui, so it gets the same tokens as the shadcn/ui file. Removes them
 * again when switched off or unmounted.
 */
export const useThemePreview = (tokens: Tokens | null, enabled: boolean): void => {
  useEffect(() => {
    if (!enabled || !tokens) return;

    const root = document.documentElement;
    const colors = shadcnColors(tokens);
    for (const [name, color] of colors) root.style.setProperty(`--${name}`, rgbToHex(color));

    return () => {
      for (const [name] of colors) root.style.removeProperty(`--${name}`);
    };
  }, [tokens, enabled]);
};
