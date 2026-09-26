import type { Metadata, Viewport } from "next";

import {
  brandColors,
  productDescription,
  productName,
  productTagline,
  titleTemplate
} from "@/config/branding";
import { I18nProvider } from "@/i18n/client";
import { getServerDictionary } from "@/i18n/server";

import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_APP_URL ?? "http://localhost:3000"
  ),
  title: {
    default: productName,
    template: titleTemplate
  },
  description: productDescription,
  applicationName: productName,
  category: "business",
  icons: {
    apple: [
      {
        sizes: "180x180",
        type: "image/png",
        url: "/icons/apple-touch-icon.png"
      }
    ],
    icon: [
      {
        sizes: "16x16",
        type: "image/png",
        url: "/icons/favicon-16x16.png"
      },
      {
        sizes: "32x32",
        type: "image/png",
        url: "/icons/favicon-32x32.png"
      },
      {
        sizes: "48x48",
        type: "image/png",
        url: "/icons/favicon-48x48.png"
      }
    ],
    shortcut: "/icons/favicon-32x32.png"
  },
  keywords: ["Veyro", productTagline, "event mobility"],
  openGraph: {
    description: productDescription,
    images: [
      {
        alt: `${productName} — ${productTagline}`,
        height: 630,
        url: "/images/veyro-open-graph.png",
        width: 1200
      }
    ],
    siteName: productName,
    title: productName,
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    description: productDescription,
    images: ["/images/veyro-open-graph.png"],
    title: productName
  }
};

export const viewport: Viewport = {
  colorScheme: "light dark",
  themeColor: [
    { color: brandColors.warmWhite, media: "(prefers-color-scheme: light)" },
    { color: brandColors.deepNavy, media: "(prefers-color-scheme: dark)" }
  ]
};

export default async function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  const { dictionary, locale } = await getServerDictionary();

  return (
    <html lang={locale}>
      <body>
        <I18nProvider dictionary={dictionary} locale={locale}>
          {children}
        </I18nProvider>
      </body>
    </html>
  );
}
