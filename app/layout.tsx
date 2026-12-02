import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Daylight Task Tracker",
  description: "Plan your day, track progress, and share your task list.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className="antialiased">{children}</body>
    </html>
  );
}
