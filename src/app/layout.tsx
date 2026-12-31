import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "NEXUS ID & Team Management System",
  description:
    "Minimal Admin & Leader management portal with direct Google Sheets integration.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full bg-zinc-50 text-zinc-950 flex flex-col selection:bg-zinc-900 selection:text-white font-sans">
        {children}
      </body>
    </html>
  );
}
