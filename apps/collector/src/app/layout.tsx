// SPDX-License-Identifier: AGPL-3.0-only
import { ScrollLine } from "@/components/dashboard/ScrollLine";
import type { Metadata } from "next";
import "@fontsource-variable/jetbrains-mono";
import "@fontsource-variable/newsreader/opsz.css";
import "@fontsource-variable/newsreader/opsz-italic.css";
import "@fontsource-variable/source-sans-3";
import "./globals.css";

export const metadata: Metadata = {
  title: "Okur Analytics",
  description: "Privacy-friendly reading analytics for technical blogs.",
  robots: { index: false, follow: false },
};

// Runs before the first paint, so the page never flashes in the other theme.
const themeInitScript = `
(function() {
  var theme;
  try { theme = localStorage.getItem('okur.theme'); } catch (e) {}
  if (theme !== 'dark' && theme !== 'light') {
    theme = window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  document.documentElement.setAttribute('data-theme', theme);
})();
`;

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeInitScript }} />
      </head>
      <body>
        {/* The drawings read the side margin of the page from here */}
        <div id="ruler" aria-hidden="true" />
        {children}
        <ScrollLine />
      </body>
    </html>
  );
}
