import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "First Aid & Home Care Assistant",
  description: "AI-powered first aid and home care guidance"
};

export default function RootLayout({
  children
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
