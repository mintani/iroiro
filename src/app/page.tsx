import { PaletteStudio } from "@/components/palette-studio/palette-studio";
import { SiteFooter } from "@/components/site/site-footer";
import { SiteHeader } from "@/components/site/site-header";

export default function Home() {
  return (
    <div className="flex min-h-dvh flex-col">
      <SiteHeader />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6 sm:py-12">
        <h1 className="max-w-xl text-2xl leading-tight font-medium tracking-tight sm:text-3xl">
          Turn any image into your theme.
        </h1>
        <p className="mt-3 max-w-2xl text-sm text-muted-foreground sm:text-base">
          Drop a picture, pick your stack, and paste one file. It holds a contrast-checked light and
          dark theme for CSS Modules, shadcn/ui, Tailwind, MUI or Mantine. The image never leaves
          your browser.
        </p>
        <PaletteStudio />
      </main>
      <SiteFooter />
    </div>
  );
}
