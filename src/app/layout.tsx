// Copyright 2026 Kayode Edoun
// Root layout: fonts, page metadata, Speed Insights, and Web Vitals reporting.

import type { Metadata } from "next";
import { SpeedInsights } from "@vercel/speed-insights/next";
import { WebVitals } from "./web-vitals";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "Cloud Security Advisor",
  description:
    "AI-assisted analysis and remediation guidance for cloud security findings",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">
        {children}
        <SpeedInsights />
        <WebVitals />
      </body>
    </html>
  );
}
