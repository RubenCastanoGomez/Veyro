import { getLegalDocuments } from "@/features/legal/legal-content";
import { LegalDocumentPage } from "@/features/legal/legal-document-page";
import { getServerLocale } from "@/i18n/server";

export default async function DriverLocationPage() {
  const locale = await getServerLocale();
  return (
    <LegalDocumentPage
      document={getLegalDocuments(locale).driverLocation}
      locale={locale}
    />
  );
}
