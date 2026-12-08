import type { Metadata, Viewport } from "next";
import { Mukta, Noto_Sans_Devanagari } from "next/font/google";
import { SITE, SITE_URL } from "@/lib/env";
import "./globals.css";

const mukta = Mukta({ weight: ["500", "600", "700", "800"], subsets: ["devanagari", "latin"], variable: "--font-mukta", display: "swap" });
const noto = Noto_Sans_Devanagari({ weight: ["400", "500", "600", "700"], subsets: ["devanagari", "latin"], variable: "--font-noto-sans", display: "swap" });

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: `${SITE.name} | ${SITE.nameEn} - ${SITE.tagline}`, template: `%s | ${SITE.name}` },
  description: SITE.description,
  applicationName: SITE.nameEn,
  icons: { icon: "/icon.png", apple: "/logo.png" },
  openGraph: {
    type: "website",
    siteName: `${SITE.name} | ${SITE.nameEn}`,
    locale: "ne_NP",
    images: [{ url: "/og-default.jpg", width: 1200, height: 630, alt: SITE.nameEn }],
  },
  twitter: { card: "summary_large_image" },
  alternates: { types: { "application/rss+xml": [{ url: "/rss.xml", title: SITE.name }] } },
  formatDetection: { telephone: false },
  ...(process.env.NEXT_PUBLIC_META_APP_ID ? { facebook: { appId: process.env.NEXT_PUBLIC_META_APP_ID } } : {}),
};

export const viewport: Viewport = { themeColor: "#c8102e", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ne" className={`${mukta.variable} ${noto.variable}`}>
      <body className="min-h-screen flex flex-col">{children}</body>
    </html>
  );
}
