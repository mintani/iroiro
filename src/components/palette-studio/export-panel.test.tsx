import { ExportPanel } from "@/components/palette-studio/export-panel";
import type { PaletteEntry } from "@/lib/color";
import { buildThemePair, TARGET_IDS, type TargetId, TARGETS } from "@/lib/theme";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";

const PALETTE: PaletteEntry[] = [
  { color: [221, 98, 62], share: 0.6 },
  { color: [35, 66, 103], share: 0.4 },
];

const Panel = ({ initial = "css" }: { initial?: TargetId }) => {
  const [target, setTarget] = useState<TargetId>(initial);
  const { contrast } = TARGETS[target];
  return (
    <ExportPanel
      palette={PALETTE}
      pair={buildThemePair(PALETTE, { contrast })}
      target={target}
      onTarget={setTarget}
      contrast={contrast}
      readableText={false}
      onReadableText={() => {}}
    />
  );
};

afterEach(cleanup);

describe("ExportPanel", () => {
  it.each(TARGET_IDS)("shows the file and where it goes for %s", (id) => {
    render(<Panel initial={id} />);
    expect(screen.getByRole("tab", { selected: true }).textContent).toBe(TARGETS[id].label);
    expect(screen.getByText(TARGETS[id].place)).toBeTruthy();
    expect(screen.getByRole("button", { name: `Copy ${TARGETS[id].fileName}` })).toBeTruthy();
    expect(screen.getByRole("button", { name: `Download ${TARGETS[id].fileName}` })).toBeTruthy();
  });

  it("switches the dark selector in the file", () => {
    render(<Panel />);
    expect(screen.getByLabelText("theme.css").textContent).toContain("prefers-color-scheme: dark");
    fireEvent.click(screen.getByRole("radio", { name: "data-theme" }));
    expect(screen.getByLabelText("theme.css").textContent).toContain('[data-theme="dark"] {');
  });

  it("offers only the options a target takes", () => {
    render(<Panel initial="mantine" />);
    expect(screen.queryByRole("radio", { name: "oklch" })).toBeNull();
    expect(screen.queryByRole("radio", { name: "System" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Primary readable as text" })).toBeNull();
  });
});
