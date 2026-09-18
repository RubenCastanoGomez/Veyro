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
  keywords: ["Veyro", productTagline, "event mobility"],
  openGraph: {
    description: productDescription,
    siteName: productName,
    title: productName,
    type: "website"
  },
  twitter: {
    card: "summary_large_image",
    description: productDescription,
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
