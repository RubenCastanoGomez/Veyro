"use client";

import { Mail } from "lucide-react";
import { FormEvent, useState } from "react";

import { useT } from "@/i18n/client";

export function ContactForm() {
  const t = useT();
  const [error, setError] = useState<string | null>(null);

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = event.currentTarget;
    const formData = new FormData(form);
    const name = String(formData.get("name") ?? "").trim();
    const company = String(formData.get("company") ?? "").trim();
    const email = String(formData.get("email") ?? "").trim();
    const message = String(formData.get("message") ?? "").trim();

    if (!name || !company || !email || !message) {
      setError(t("common.error"));
      return;
    }

    setError(null);
    const body = encodeURIComponent(
      [`Name: ${name}`, `Company: ${company}`, `Email: ${email}`, "", message]
        .filter(Boolean)
        .join("\n")
    );

    window.location.href = `mailto:demo@veyro.app?subject=Veyro%20demo&body=${body}`;
  }

  return (
    <form
      className="mx-auto mt-7 grid max-w-2xl gap-3 text-left sm:grid-cols-2"
      onSubmit={handleSubmit}
    >
      <label className="grid gap-2 text-sm font-medium text-ink">
        <span>{t("common.name")}</span>
        <input
          className="focus-ring h-12 rounded-2xl border border-line/70 bg-panel/86 px-3 text-sm"
          name="name"
          required
          type="text"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-ink">
        <span>{t("public.company")}</span>
        <input
          className="focus-ring h-12 rounded-2xl border border-line/70 bg-panel/86 px-3 text-sm"
          name="company"
          required
          type="text"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-ink sm:col-span-2">
        <span>{t("common.email")}</span>
        <input
          className="focus-ring h-12 rounded-2xl border border-line/70 bg-panel/86 px-3 text-sm"
          name="email"
          required
          type="email"
        />
      </label>
      <label className="grid gap-2 text-sm font-medium text-ink sm:col-span-2">
        <span>{t("common.message")}</span>
        <textarea
          className="focus-ring min-h-32 rounded-2xl border border-line/70 bg-panel/86 px-3 py-3 text-sm"
          name="message"
          required
        />
      </label>
      <p className="text-sm leading-6 text-muted sm:col-span-2">
        {t("public.contactPending")}
      </p>
      {error ? (
        <p className="text-sm font-semibold text-danger sm:col-span-2">
          {error}
        </p>
      ) : null}
      <button
        className="interactive-lift inline-flex h-12 items-center justify-center gap-2 rounded-2xl border border-action/80 bg-action px-5 text-sm font-semibold text-action-foreground shadow-glow sm:col-span-2"
        type="submit"
      >
        {t("public.sendEmail")}
        <Mail className="h-4 w-4" aria-hidden="true" />
      </button>
    </form>
  );
}
