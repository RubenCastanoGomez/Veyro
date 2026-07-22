import {
  defaultLocale,
  getDictionary,
  translate,
  type TranslationParameters
} from "@veyro/i18n";

const dictionary = getDictionary(defaultLocale);

export function mobileText(
  key: string,
  parameters?: TranslationParameters
): string {
  return translate(dictionary, `mobile.${key}`, parameters);
}
