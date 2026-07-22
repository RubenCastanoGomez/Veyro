import {
  translate as translateShared,
  type Dictionary,
  type TranslationParameters
} from "@veyro/i18n";

export {
  dictionaries,
  getDictionary,
  type Dictionary,
  type TranslationParameters
} from "@veyro/i18n";

export function translate(
  dictionary: Dictionary,
  key: string,
  params?: TranslationParameters
) {
  return translateShared(dictionary, key, params, {
    onMissingTranslation:
      process.env.NODE_ENV === "development"
        ? (missingKey) => {
            console.warn(`Missing translation for "${missingKey}".`);
          }
        : undefined
  });
}
