type Translate = (
  key: string,
  params?: Record<string, string | number>
) => string;

function translatedOrHumanized(t: Translate, key: string, value: string) {
  const label = t(key);

  if (label !== key) {
    return label;
  }

  return value
    .replaceAll("_", " ")
    .replaceAll("-", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

export function statusLabel(t: Translate, status: string) {
  return translatedOrHumanized(t, `status.${status}`, status);
}

export function priorityLabel(t: Translate, priority: string) {
  return translatedOrHumanized(t, `priority.${priority}`, priority);
}

export function locationTypeLabel(t: Translate, type: string) {
  return translatedOrHumanized(t, `locationTypes.${type}`, type);
}

export function standbyModeLabel(t: Translate, mode: string | null) {
  if (!mode) {
    return t("standby.general_availability");
  }

  return translatedOrHumanized(t, `standby.${mode}`, mode);
}

export function transferEventLabel(t: Translate, eventType: string) {
  return translatedOrHumanized(t, `transferEvents.${eventType}`, eventType);
}
