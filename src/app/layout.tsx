import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "PromiseGuard — AI Support Chat Policy Auditor",
  description: "Audit AI support transcripts against refund and TOS policies.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body className="min-h-screen bg-slate-950 text-slate-100 antialiased">{children}</body>
    </html>
  );
}
