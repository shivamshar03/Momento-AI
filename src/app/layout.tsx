import type { Metadata } from "next";
import "@fontsource-variable/inter/wght.css";
import "./design-tokens.css";
import "./globals.css";
export const metadata: Metadata = {
  title: "Memento AI · Personal workspace",
  description:
    "A home for your notes, links, files, belongings, and reminders.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head><script src="/appearance.js" /></head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
