"use client";

import { copyWithToast, useCopiedFlash } from "@/components/palette-studio/copy";
import { downloadText } from "@/components/palette-studio/download";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Toggle } from "@/components/ui/toggle";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import type { PaletteEntry } from "@/lib/color";
import {
  checkTokens,
  type ColorFormat,
  type DarkMode,
  describePair,
  TARGET_IDS,
  type TargetId,
  TARGETS,
  TEXT_CONTRAST,
  type ThemePair,
} from "@/lib/theme";
import { Check, Copy, Download } from "lucide-react";
import { type ReactNode, useId, useState } from "react";
import { toast } from "sonner";

const DARK_LABELS: Record<DarkMode, string> = {
  media: "System",
  class: ".dark",
  data: "data-theme",
};

const isTarget = (value: string): value is TargetId =>
  (TARGET_IDS as readonly string[]).includes(value);

/** A labelled control in the options row. */
const Option = ({ label, children }: { label: string; children: (id: string) => ReactNode }) => {
  const id = useId();
  return (
    <div className="flex items-center gap-2">
      <span id={id} className="text-xs text-muted-foreground">
        {label}
      </span>
      {children(id)}
    </div>
  );
};

type CodeFileProps = {
  name: string;
  text: string;
  /** Present on the file itself, absent on the usage sample. */
  onDownload?: () => void;
};

/** A named block of code with a copy button, and a download when it is a file. */
const CodeFile = ({ name, text, onDownload }: CodeFileProps) => {
  const [copied, flash] = useCopiedFlash();
  const Icon = copied ? Check : Copy;

  return (
    <div className="overflow-hidden rounded-md border">
      <div className="flex flex-wrap items-center gap-2 border-b px-3 py-2">
        <span className="min-w-0 flex-1 truncate font-mono text-xs">{name}</span>
        <Button
          size="sm"
          variant={onDownload ? "default" : "ghost"}
          aria-label={`Copy ${name}`}
          onClick={() => {
            void copyWithToast(text, name).then((ok) => {
              if (ok) flash();
            });
          }}
        >
          <Icon className="size-3.5" aria-hidden="true" />
          {copied ? "Copied" : "Copy"}
        </Button>
        {onDownload ? (
          <Button size="sm" variant="outline" aria-label={`Download ${name}`} onClick={onDownload}>
            <Download className="size-3.5" aria-hidden="true" />
            Download
          </Button>
        ) : null}
      </div>
      {/* Focusable, so a keyboard can scroll it. */}
      <pre
        // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex
        tabIndex={0}
        aria-label={name}
        className="max-h-96 overflow-auto bg-muted/40 p-4 font-mono text-xs leading-relaxed"
      >
        <code>{text}</code>
      </pre>
    </div>
  );
};

/** What the contrast rules found and changed, in the words the skill uses too. */
const ContrastReport = ({ pair, contrast }: { pair: ThemePair; contrast: number }) => {
  const rows = (["light", "dark"] as const).flatMap((mode) =>
    checkTokens(pair[mode].tokens, contrast).map((row) => ({ ...row, mode }))
  );
  const low = rows.filter(({ pass }) => !pass);

  return (
    <div className="text-xs text-muted-foreground">
      <p className="text-foreground">
        {rows.length - low.length} of {rows.length} contrast pairs pass, light and dark together.
      </p>
      <ul className="mt-1.5 grid gap-1">
        {low.map(({ mode, front, back, ratio, target }) => (
          <li key={`${mode}-${front}-${back}`} className="text-destructive">
            {mode}: {front} on {back} is {ratio.toFixed(2)}:1, needs {target}:1.
          </li>
        ))}
        {describePair(pair).map((note) => (
          <li key={note}>{note}</li>
        ))}
      </ul>
    </div>
  );
};

type ExportPanelProps = {
  palette: PaletteEntry[];
  pair: ThemePair;
  target: TargetId;
  onTarget: (target: TargetId) => void;
  /** Ratio the pair was built with. */
  contrast: number;
  readableText: boolean;
  onReadableText: (readable: boolean) => void;
};

/** Pick a stack, get the file it takes, where it goes and how it is used. */
export const ExportPanel = ({
  palette,
  pair,
  target: id,
  onTarget,
  contrast,
  readableText,
  onReadableText,
}: ExportPanelProps) => {
  const [dark, setDark] = useState<DarkMode>("media");
  const [notation, setNotation] = useState<ColorFormat>("hex");

  const target = TARGETS[id];
  const options = {
    dark,
    notation: target.notations.includes(notation) ? notation : target.notations[0],
  };
  const text = target.render(pair, palette, options);
  const usage = target.usage(options);
  const hasTheme = id !== "hex";
  const alwaysReadable = target.contrast >= TEXT_CONTRAST;

  return (
    <Tabs
      value={id}
      onValueChange={(next) => {
        if (isTarget(next)) onTarget(next);
      }}
      className="gap-5"
    >
      <div>
        <h3 className="text-sm font-medium">What are you building with?</h3>
        <TabsList
          aria-label="Stack"
          className="mt-3 h-auto max-w-full flex-wrap justify-start gap-0.5"
        >
          {TARGET_IDS.map((value) => (
            <TabsTrigger key={value} value={value} className="h-9 flex-none px-3">
              {TARGETS[value].label}
            </TabsTrigger>
          ))}
        </TabsList>
      </div>

      {/* A panel per tab, so every trigger's aria-controls points at something. */}
      {TARGET_IDS.map((value) => (
        <TabsContent key={value} value={value} className="grid grid-cols-[minmax(0,1fr)] gap-5">
          <div className="max-w-2xl text-sm">
            <p>{target.place}</p>
            {target.note ? <p className="mt-1 text-muted-foreground">{target.note}</p> : null}
          </div>

          {hasTheme ? (
            <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
              {target.darkModes.length > 0 ? (
                <Option label="Dark when">
                  {(labelId) => (
                    <ToggleGroup
                      type="single"
                      size="sm"
                      variant="outline"
                      aria-labelledby={labelId}
                      value={dark}
                      onValueChange={(next) => {
                        if (next === "media" || next === "class" || next === "data") setDark(next);
                      }}
                    >
                      {target.darkModes.map((mode) => (
                        <ToggleGroupItem key={mode} value={mode}>
                          {DARK_LABELS[mode]}
                        </ToggleGroupItem>
                      ))}
                    </ToggleGroup>
                  )}
                </Option>
              ) : null}

              {target.notations.length > 1 ? (
                <Option label="Colors in">
                  {(labelId) => (
                    <ToggleGroup
                      type="single"
                      size="sm"
                      variant="outline"
                      aria-labelledby={labelId}
                      value={options.notation}
                      onValueChange={(next) => {
                        if (next === "hex" || next === "oklch") setNotation(next);
                      }}
                    >
                      <ToggleGroupItem value="hex">hex</ToggleGroupItem>
                      <ToggleGroupItem value="oklch">oklch</ToggleGroupItem>
                    </ToggleGroup>
                  )}
                </Option>
              ) : null}

              {alwaysReadable ? null : (
                <Toggle
                  size="sm"
                  variant="outline"
                  className="px-3"
                  pressed={readableText}
                  onPressedChange={onReadableText}
                >
                  Primary readable as text
                </Toggle>
              )}
            </div>
          ) : null}

          <CodeFile
            name={target.fileName}
            text={text}
            onDownload={() => {
              downloadText(text, target.fileName, target.mediaType);
              toast(`Saving ${target.fileName}`);
            }}
          />

          {hasTheme ? <ContrastReport pair={pair} contrast={contrast} /> : null}

          {usage ? (
            <div>
              <h3 className="mb-3 text-sm font-medium">Then use it</h3>
              <CodeFile name={usage.title} text={usage.text} />
            </div>
          ) : null}
        </TabsContent>
      ))}
    </Tabs>
  );
};
