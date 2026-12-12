import type { Metadata } from "next";
import "./globals.css";
import { AppProviders } from "@/components/providers/app-providers";

export const metadata: Metadata = {
  title: "AKTU Study Hub | Notes, PYQs, Short Notes & AI Exam Summarizer",
  description:
    "Complete academic platform for AKTU B.Tech students: unit-wise university notes, previous year question papers, short revision notes, and Gemini AI exam summarizer.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" suppressHydrationWarning>
      <body className="font-sans antialiased min-h-screen">
        <AppProviders>{children}</AppProviders>
      </body>
    </html>
  );
}
