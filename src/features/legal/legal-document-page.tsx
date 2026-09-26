import Link from "next/link";

import { Wordmark } from "@/components/brand/wordmark";
import { LEGAL_CONFIG_COMPLETE } from "@/config/legal";

import type { LegalDocument } from "./legal-content";

type Props = {
  document: LegalDocument;
  locale: "en" | "es";
};

export function LegalDocumentPage({ document, locale }: Props) {
  const updatedLabel =
    locale === "es" ? "Última actualización" : "Last updated";
  const contentsLabel = locale === "es" ? "Contenido" : "Contents";

  return (
    <main className="min-h-screen bg-surface px-4 py-8 text-ink sm:px-6 sm:py-12">
      <article className="mx-auto w-full max-w-4xl">
        <header className="border-b border-line pb-8">
          <Link aria-label="Veyro" className="inline-flex" href="/">
            <Wordmark showTagline />
          </Link>
          <h1 className="mt-8 text-3xl font-semibold sm:text-4xl">
            {document.title}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-7 text-muted">
            {document.description}
          </p>
          <p className="mt-4 text-sm font-medium text-muted">
            {updatedLabel}: {document.version}
          </p>
          {!LEGAL_CONFIG_COMPLETE ? (
            <p className="mt-4 rounded-xl border border-warning/40 bg-warning/10 p-3 text-sm leading-6 text-ink">
              {locale === "es"
                ? "Configuración jurídica pendiente antes del uso comercial en producción. Veyro todavía no es una sociedad constituida."
                : "Legal identity configuration is required before commercial production use. Veyro is not yet an incorporated company."}
            </p>
          ) : null}
        </header>

        <nav aria-label={contentsLabel} className="border-b border-line py-6">
          <p className="text-sm font-semibold uppercase tracking-wide text-muted">
            {contentsLabel}
          </p>
          <ol className="mt-3 grid gap-2 sm:grid-cols-2">
            {document.sections.map((section, index) => (
              <li key={section.heading}>
                <a
                  className="text-sm font-medium text-action hover:underline"
                  href={`#section-${index + 1}`}
                >
                  {section.heading}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <div className="grid gap-10 py-8">
          {document.sections.map((section, index) => (
            <section
              id={`section-${index + 1}`}
              key={section.heading}
              className="scroll-mt-24"
            >
              <h2 className="text-xl font-semibold sm:text-2xl">
                {section.heading}
              </h2>
              <div className="mt-4 grid max-w-3xl gap-4 text-[15px] leading-7 text-muted sm:text-base">
                {section.paragraphs.map((paragraph) => (
                  <p key={paragraph}>{paragraph}</p>
                ))}
                {section.bullets ? (
                  <ul className="list-disc space-y-2 pl-5">
                    {section.bullets.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                ) : null}
              </div>
            </section>
          ))}
        </div>

        <footer className="flex flex-wrap gap-x-5 gap-y-3 border-t border-line py-6 text-sm font-medium text-action">
          <Link href="/privacy">
            {locale === "es" ? "Privacidad" : "Privacy"}
          </Link>
          <Link href="/terms">{locale === "es" ? "Términos" : "Terms"}</Link>
          <Link href="/cookies">
            {locale === "es" ? "Cookies y almacenamiento" : "Cookies & storage"}
          </Link>
          <Link href="/legal">
            {locale === "es" ? "Aviso legal" : "Legal notice"}
          </Link>
          <Link href="/driver-location">
            {locale === "es" ? "Ubicación de Drivers" : "Driver location"}
          </Link>
        </footer>
      </article>
    </main>
  );
}
