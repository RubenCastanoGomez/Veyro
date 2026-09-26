import { LEGAL_DOCUMENT_VERSIONS } from "@veyro/domain";

const placeholders = {
  legalEmail: "[LEGAL CONTACT EMAIL]",
  operatorIdentifier: "[LEGAL IDENTIFICATION NUMBER]",
  operatorName: "[LEGAL OPERATOR NAME]",
  privacyEmail: "[PRIVACY CONTACT EMAIL]",
  registeredAddress: "[REGISTERED ADDRESS]"
} as const;

function configured(value: string | undefined, fallback: string) {
  const normalized = value?.trim();
  return normalized ? normalized : fallback;
}

export const legalConfig = {
  brandName: "VEYRO",
  country: configured(process.env.NEXT_PUBLIC_LEGAL_COUNTRY, "[COUNTRY]"),
  legalEmail: configured(
    process.env.NEXT_PUBLIC_LEGAL_CONTACT_EMAIL,
    placeholders.legalEmail
  ),
  operatorIdentifier: configured(
    process.env.NEXT_PUBLIC_LEGAL_OPERATOR_IDENTIFIER,
    placeholders.operatorIdentifier
  ),
  operatorName: configured(
    process.env.NEXT_PUBLIC_LEGAL_OPERATOR_NAME,
    placeholders.operatorName
  ),
  privacyEmail: configured(
    process.env.NEXT_PUBLIC_PRIVACY_CONTACT_EMAIL,
    placeholders.privacyEmail
  ),
  registeredAddress: configured(
    process.env.NEXT_PUBLIC_LEGAL_REGISTERED_ADDRESS,
    placeholders.registeredAddress
  ),
  tagline: "Smart Event Mobility",
  versions: LEGAL_DOCUMENT_VERSIONS
} as const;

export const legalConfigMissingFields = Object.entries({
  country: legalConfig.country,
  legalEmail: legalConfig.legalEmail,
  operatorIdentifier: legalConfig.operatorIdentifier,
  operatorName: legalConfig.operatorName,
  privacyEmail: legalConfig.privacyEmail,
  registeredAddress: legalConfig.registeredAddress
})
  .filter(([, value]) => value.startsWith("["))
  .map(([key]) => key);

export const LEGAL_CONFIG_COMPLETE = legalConfigMissingFields.length === 0;

export { placeholders as legalPlaceholders };
