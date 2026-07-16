import { describe, expect, it } from "vitest";

import { localeFromAcceptLanguage, resolveLocale } from "@/i18n/config";
import { getDictionary, translate } from "@/i18n/dictionaries";

describe("internationalization", () => {
  it("resolves supported locales and browser language fallbacks", () => {
    expect(resolveLocale("en")).toBe("en");
    expect(resolveLocale("es")).toBe("es");
    expect(resolveLocale("fr")).toBe("en");
    expect(localeFromAcceptLanguage("es-ES,es;q=0.9,en;q=0.8")).toBe("es");
  });

  it("translates public navigation and statuses in English and Spanish", () => {
    expect(translate(getDictionary("en"), "common.howItWorks")).toBe(
      "How it works"
    );
    expect(translate(getDictionary("es"), "common.howItWorks")).toBe(
      "Cómo funciona"
    );
    expect(translate(getDictionary("en"), "status.needs_attention")).toBe(
      "Needs attention"
    );
    expect(translate(getDictionary("es"), "status.needs_attention")).toBe(
      "Requiere atención"
    );
    expect(translate(getDictionary("en"), "status.rejected")).toBe("Rejected");
    expect(translate(getDictionary("es"), "status.rejected")).toBe("Rechazado");
    expect(translate(getDictionary("en"), "map.tracking")).toBe("Tracking");
    expect(translate(getDictionary("es"), "map.type.satellite")).toBe(
      "Satélite"
    );
    expect(translate(getDictionary("en"), "locationTypes.airport")).toBe(
      "Airport"
    );
    expect(translate(getDictionary("es"), "locationTypes.airport")).toBe(
      "Aeropuerto"
    );
    expect(translate(getDictionary("en"), "eventContext.selectTitle")).toBe(
      "Select event"
    );
    expect(translate(getDictionary("es"), "eventContext.noEventsTitle")).toBe(
      "No tienes ningún evento activo asignado."
    );
  });

  it("uses a readable fallback for missing keys instead of exposing raw keys", () => {
    expect(translate(getDictionary("en"), "missing.key")).toBe("Key");
  });
});
