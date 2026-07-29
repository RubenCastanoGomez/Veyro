"use client";

import { useEffect, useRef } from "react";

import { selectActiveEventAction } from "@/features/event-context/actions";

export function AutoActivateEvent({
  eventId,
  label
}: {
  eventId: string;
  label: string;
}) {
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    formRef.current?.requestSubmit();
  }, []);

  return (
    <main className="app-shell-bg grid min-h-screen place-items-center px-4 text-ink">
      <form action={selectActiveEventAction} ref={formRef}>
        <input name="eventId" type="hidden" value={eventId} />
        <button
          className="focus-ring rounded-2xl border border-line/70 bg-panel/78 px-4 py-3 text-sm font-semibold shadow-soft"
          type="submit"
        >
          {label}
        </button>
      </form>
    </main>
  );
}
