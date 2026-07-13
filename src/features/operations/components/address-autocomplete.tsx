"use client";

/* eslint-disable react-hooks/set-state-in-effect */

import { Check, Loader2, MapPin, Search, X } from "lucide-react";
import { useEffect, useId, useRef, useState } from "react";

import { Button } from "@/components/ui/button";
import { useI18n, useT } from "@/i18n/client";
import { cn } from "@/lib/utils/cn";
import type { GeocodedLocation } from "@/features/geocoding/types";

type SearchState = "error" | "idle" | "loading" | "no_results" | "results";

type AddressAutocompleteProps = {
  disabled?: boolean;
  selectedAddress: GeocodedLocation | null;
  value: string;
  onChange: (value: string) => void;
  onSelect: (address: GeocodedLocation) => void;
};

type SearchResponse = {
  code?: string;
  results?: GeocodedLocation[];
};

export function AddressAutocomplete({
  disabled = false,
  selectedAddress,
  value,
  onChange,
  onSelect
}: AddressAutocompleteProps) {
  const t = useT();
  const { locale } = useI18n();
  const inputId = useId();
  const listboxId = `${inputId}-listbox`;
  const abortRef = useRef<AbortController | null>(null);
  const requestIdRef = useRef(0);
  const [activeIndex, setActiveIndex] = useState(-1);
  const [isOpen, setIsOpen] = useState(false);
  const [results, setResults] = useState<GeocodedLocation[]>([]);
  const [state, setState] = useState<SearchState>("idle");
  const [errorCode, setErrorCode] = useState<string | null>(null);
  const trimmedValue = value.trim();
  const hasSelectedAddress =
    selectedAddress?.formattedAddress &&
    selectedAddress.formattedAddress === trimmedValue;

  useEffect(() => {
    abortRef.current?.abort();
    setActiveIndex(-1);
    setErrorCode(null);

    if (disabled || hasSelectedAddress) {
      setState("idle");
      setResults([]);
      setIsOpen(false);
      return;
    }

    if (trimmedValue.length === 0) {
      setState("idle");
      setResults([]);
      setIsOpen(false);
      return;
    }

    if (trimmedValue.length < 3) {
      setState("idle");
      setResults([]);
      setIsOpen(false);
      return;
    }

    const controller = new AbortController();
    const requestId = requestIdRef.current + 1;

    requestIdRef.current = requestId;
    abortRef.current = controller;
    setState("loading");
    setIsOpen(true);

    const timeout = window.setTimeout(async () => {
      const params = new URLSearchParams({
        limit: "6",
        locale,
        query: trimmedValue
      });

      try {
        const response = await fetch(`/api/geocoding/search?${params}`, {
          signal: controller.signal
        });

        const payload = (await response.json()) as SearchResponse;

        if (!response.ok) {
          throw new Error(payload.code ?? "geocoding_unavailable");
        }

        const nextResults = payload.results ?? [];

        if (requestIdRef.current !== requestId) {
          return;
        }

        setResults(nextResults);
        setState(nextResults.length > 0 ? "results" : "no_results");
        setIsOpen(true);
      } catch (error) {
        if (controller.signal.aborted) {
          return;
        }

        if (requestIdRef.current !== requestId) {
          return;
        }

        setResults([]);
        setErrorCode(
          error instanceof Error ? error.message : "geocoding_unavailable"
        );
        setState("error");
        setIsOpen(true);
      }
    }, 320);

    return () => {
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [disabled, hasSelectedAddress, locale, trimmedValue]);

  function selectAddress(address: GeocodedLocation) {
    onSelect(address);
    setResults([]);
    setState("idle");
    setErrorCode(null);
    setIsOpen(false);
    setActiveIndex(-1);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (event.key === "Escape") {
      setIsOpen(false);
      setActiveIndex(-1);
      return;
    }

    if (!isOpen || results.length === 0) {
      return;
    }

    if (event.key === "ArrowDown") {
      event.preventDefault();
      setActiveIndex((current) =>
        current >= results.length - 1 ? 0 : current + 1
      );
      return;
    }

    if (event.key === "ArrowUp") {
      event.preventDefault();
      setActiveIndex((current) =>
        current <= 0 ? results.length - 1 : current - 1
      );
      return;
    }

    if (event.key === "Enter" && activeIndex >= 0) {
      event.preventDefault();
      const selected = results[activeIndex];

      if (selected) {
        selectAddress(selected);
      }
    }
  }

  return (
    <div className="relative md:col-span-2">
      <label
        className="mb-1 block text-sm font-medium text-ink"
        htmlFor={inputId}
      >
        {t("locations.address")}
      </label>
      <div className="relative">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted"
          aria-hidden="true"
        />
        <input
          aria-activedescendant={
            activeIndex >= 0 ? `${listboxId}-${activeIndex}` : undefined
          }
          aria-autocomplete="list"
          aria-controls={listboxId}
          aria-expanded={isOpen}
          aria-haspopup="listbox"
          className="focus-ring h-12 w-full rounded-2xl border border-line bg-panel py-2 pl-10 pr-12 text-sm text-ink shadow-soft outline-none placeholder:text-muted"
          disabled={disabled}
          id={inputId}
          placeholder={t("locations.searchAddressPlaceholder")}
          role="combobox"
          type="text"
          value={value}
          onChange={(event) => onChange(event.target.value)}
          onFocus={() => {
            if (
              results.length > 0 ||
              state === "error" ||
              state === "no_results"
            ) {
              setIsOpen(true);
            }
          }}
          onBlur={() => setIsOpen(false)}
          onKeyDown={onKeyDown}
        />
        {state === "loading" ? (
          <Loader2
            className="absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 animate-spin text-muted"
            aria-hidden="true"
          />
        ) : selectedAddress ? (
          <Button
            aria-label={t("locations.changeAddress")}
            className="absolute right-1.5 top-1.5 h-9 w-9"
            size="icon"
            type="button"
            variant="ghost"
            onClick={() => {
              onChange("");
              setIsOpen(false);
            }}
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </Button>
        ) : null}
      </div>

      <p
        aria-live="polite"
        className="mt-2 flex items-center gap-2 text-xs text-muted"
      >
        {hasSelectedAddress ? (
          <>
            <Check className="h-3.5 w-3.5 text-success" aria-hidden="true" />
            {t("locations.addressSelected")}
          </>
        ) : trimmedValue.length > 0 && trimmedValue.length < 3 ? (
          t("locations.startTypingAddress")
        ) : (
          t("locations.selectAddressHelp")
        )}
      </p>

      {isOpen ? (
        <div
          className="absolute z-40 mt-2 max-h-72 w-full overflow-y-auto rounded-2xl border border-line bg-panel p-2 shadow-floating"
          id={listboxId}
          role="listbox"
        >
          {state === "results"
            ? results.map((result, index) => (
                <button
                  aria-selected={activeIndex === index}
                  className={cn(
                    "focus-ring flex w-full items-start gap-3 rounded-xl px-3 py-2 text-left text-sm",
                    activeIndex === index
                      ? "bg-action/10 text-ink"
                      : "text-ink hover:bg-surface"
                  )}
                  id={`${listboxId}-${index}`}
                  key={result.id}
                  role="option"
                  type="button"
                  onMouseEnter={() => setActiveIndex(index)}
                  onMouseDown={(event) => event.preventDefault()}
                  onClick={() => selectAddress(result)}
                >
                  <MapPin
                    className="mt-0.5 h-4 w-4 shrink-0 text-action"
                    aria-hidden="true"
                  />
                  <span>
                    <span className="block font-medium">
                      {result.formattedAddress}
                    </span>
                    {result.city || result.country ? (
                      <span className="mt-0.5 block text-xs text-muted">
                        {[result.city, result.country]
                          .filter(Boolean)
                          .join(", ")}
                      </span>
                    ) : null}
                  </span>
                </button>
              ))
            : null}

          {state === "loading" ? (
            <p className="px-3 py-2 text-sm text-muted">
              {t("locations.searchingAddress")}
            </p>
          ) : null}
          {state === "no_results" ? (
            <p className="px-3 py-2 text-sm text-muted">
              {t("locations.noAddressesFound")}
            </p>
          ) : null}
          {state === "error" ? (
            <p className="px-3 py-2 text-sm text-danger">
              {errorCode === "geocoding_rate_limited"
                ? t("locations.addressSearchRateLimited")
                : errorCode === "geocoding_misconfigured"
                  ? t("locations.addressSearchNotConfigured")
                  : t("locations.addressSearchFailed")}
            </p>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}
