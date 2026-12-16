import type { Metadata, Viewport } from "next";
import { GeistSans } from "geist/font/sans";
import { GeistMono } from "geist/font/mono";
import "./globals.css";

export const metadata: Metadata = {
  title: "Protocol Explorer · Learn how the internet works",
  description:
    "Explore internet protocols packet by packet with a 3D network map, a sequence diagram and annotated captures for HTTP, DNS, TCP, TLS, QUIC and more.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#f6f8fa" },
    { media: "(prefers-color-scheme: dark)", color: "#10141c" },
  ],
};

/**
 * Applied before first paint so a dark-theme reload does not flash light.
 * The React state picks the same value up again on mount.
 */
const themeBootstrap = `
try {
  var saved = localStorage.getItem("protocol-explorer-theme");
  if (saved === "light") document.documentElement.dataset.theme = "light";
} catch {}`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-theme="dark" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeBootstrap }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
