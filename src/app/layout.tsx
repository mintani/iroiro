import { Providers } from "@/components/providers";
import { Toaster } from "@/components/ui/sonner";
import type { Metadata, Viewport } from "next";
import { GeistMono } from "geist/font/mono";
import { GeistSans } from "geist/font/sans";
import "./globals.css";

export const metadata: Metadata = {
  title: "iroiro — a light and dark theme for your stack from any image",
  description:
    "Drop an image, pick CSS Modules, shadcn/ui, Tailwind, MUI or Mantine, and paste one contrast-checked theme file with light and dark. Runs entirely in your browser.",
};

export const viewport: Viewport = {
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#fbfbfc" },
    { media: "(prefers-color-scheme: dark)", color: "#131316" },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      // On the root, because Tailwind sets the font of code and pre from there.
      className={`${GeistSans.variable} ${GeistMono.variable}`}
      suppressHydrationWarning
    >
      <head>
        {/* The Workers bundle is built with esbuild keepNames, which rewrites the function
            next-themes stringifies into its pre-paint script. Without this shim that script
            throws in the browser and dark mode only lands after hydration. */}
        <script
          dangerouslySetInnerHTML={{
            __html: "window.__name=window.__name||function(fn){return fn}",
          }}
        />
      </head>
      <body className="font-sans antialiased">
        <Providers>
          {children}
          <Toaster position="bottom-center" />
        </Providers>
      </body>
    </html>
  );
}
