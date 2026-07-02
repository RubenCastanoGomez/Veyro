import type { Metadata } from "next";

import {
  productDescription,
  productName,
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
  openGraph: {
    description:
      "Veyro automatiza transfers, asignaciones de drivers, coordinación de vehículos y operaciones en tiempo real para eventos complejos.",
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
