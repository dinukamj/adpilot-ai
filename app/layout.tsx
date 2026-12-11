import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AdPilot — your Meta Ads analyst, in chat",
  description:
    "Connect your Meta Ads account to Claude and ask your data anything. Every change is proposed, previewed, and approved by you — with a full audit trail and one-click undo.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
