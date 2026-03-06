import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Landing Gen",
  description: "Generate landing pages with Claude Code",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="pt-BR">
      <body className="bg-zinc-950 text-zinc-100 antialiased">{children}</body>
    </html>
  );
}
