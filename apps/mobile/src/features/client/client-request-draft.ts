import {
  type Dispatch,
  type SetStateAction,
  useCallback,
  useEffect,
  useRef,
  useState
} from "react";

import { privateCache } from "@mobile/storage";

export type ClientTransferDraft = {
  airline: string;
  destinationId: string;
  fitsStandardVehicle: "no" | "unsure" | "yes";
  flightDate: string;
  flightNumber: string;
  flightOrigin: string;
  flightTerminal: string;
  flightTime: string;
  isFlightRelated: boolean;
  luggageCount: number;
  notes: string;
  originId: string;
  passengerCount: number;
  passengerReference: string;
  pickupDate: string;
  pickupMode: "now" | "scheduled";
  pickupTime: string;
};

export const emptyClientTransferDraft: ClientTransferDraft = {
  airline: "",
  destinationId: "",
  fitsStandardVehicle: "yes",
  flightDate: "",
  flightNumber: "",
  flightOrigin: "",
  flightTerminal: "",
  flightTime: "",
  isFlightRelated: false,
  luggageCount: 0,
  notes: "",
  originId: "",
  passengerCount: 1,
  passengerReference: "",
  pickupDate: "",
  pickupMode: "scheduled",
  pickupTime: ""
};

export function updateHydratedDraft(
  current: ClientTransferDraft,
  next: SetStateAction<ClientTransferDraft>,
  isHydrated: boolean
) {
  if (!isHydrated) return current;
  return typeof next === "function" ? next(current) : next;
}

type DateTimeParts = {
  day: number;
  hour: number;
  minute: number;
  month: number;
  second: number;
  year: number;
};

function getPartsInTimeZone(value: Date, timeZone: string) {
  try {
    const parts = new Intl.DateTimeFormat("en-US", {
      day: "2-digit",
      hour: "2-digit",
      hourCycle: "h23",
      minute: "2-digit",
      month: "2-digit",
      second: "2-digit",
      timeZone,
      year: "numeric"
    }).formatToParts(value);
    const values = Object.fromEntries(
      parts
        .filter((part) => part.type !== "literal")
        .map((part) => [part.type, Number(part.value)])
    ) as Partial<DateTimeParts>;
    if (
      values.day === undefined ||
      values.hour === undefined ||
      values.minute === undefined ||
      values.month === undefined ||
      values.second === undefined ||
      values.year === undefined
    ) {
      return null;
    }
    return values as DateTimeParts;
  } catch {
    return null;
  }
}

function getTimeZoneOffset(value: Date, timeZone: string) {
  const parts = getPartsInTimeZone(value, timeZone);
  if (!parts) return null;
  const roundedTimestamp = Math.floor(value.getTime() / 1000) * 1000;
  return (
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second
    ) - roundedTimestamp
  );
}

export function composeLocalDateTime(
  date: string,
  time: string,
  timeZone: string
) {
  const dateMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date.trim());
  const timeMatch = /^(\d{2}):(\d{2})$/.exec(time.trim());
  if (!dateMatch || !timeMatch) return null;
  const [, yearValue, monthValue, dayValue] = dateMatch;
  const [, hourValue, minuteValue] = timeMatch;
  const year = Number(yearValue);
  const month = Number(monthValue);
  const day = Number(dayValue);
  const hour = Number(hourValue);
  const minute = Number(minuteValue);
  const calendarValue = new Date(Date.UTC(year, month - 1, day, hour, minute));
  if (
    calendarValue.getUTCFullYear() !== year ||
    calendarValue.getUTCMonth() !== month - 1 ||
    calendarValue.getUTCDate() !== day ||
    calendarValue.getUTCHours() !== hour ||
    calendarValue.getUTCMinutes() !== minute
  ) {
    return null;
  }
  const requestedTimestamp = calendarValue.getTime();
  let candidateTimestamp = requestedTimestamp;
  for (let iteration = 0; iteration < 3; iteration += 1) {
    const offset = getTimeZoneOffset(new Date(candidateTimestamp), timeZone);
    if (offset === null) return null;
    candidateTimestamp = requestedTimestamp - offset;
  }
  const candidate = new Date(candidateTimestamp);
  const candidateParts = getPartsInTimeZone(candidate, timeZone);
  if (
    !candidateParts ||
    candidateParts.year !== year ||
    candidateParts.month !== month ||
    candidateParts.day !== day ||
    candidateParts.hour !== hour ||
    candidateParts.minute !== minute
  ) {
    return null;
  }
  return candidate.toISOString();
}

export function useClientTransferDraft(eventId: string) {
  const [state, setState] = useState(() => ({
    draft: emptyClientTransferDraft,
    eventId,
    isHydrated: false
  }));
  const hydratedEvent = useRef<string | null>(null);
  const draft =
    state.eventId === eventId ? state.draft : emptyClientTransferDraft;
  const isHydrated = state.eventId === eventId && state.isHydrated;

  const setDraft = useCallback<Dispatch<SetStateAction<ClientTransferDraft>>>(
    (next) => {
      setState((currentState) => {
        if (!isHydrated) return currentState;
        const currentDraft =
          currentState.eventId === eventId
            ? currentState.draft
            : emptyClientTransferDraft;
        return {
          draft: updateHydratedDraft(currentDraft, next, isHydrated),
          eventId,
          isHydrated: true
        };
      });
    },
    [eventId, isHydrated]
  );

  useEffect(() => {
    let active = true;
    hydratedEvent.current = null;
    void privateCache
      .get<ClientTransferDraft>(eventId, "client-transfer-draft")
      .then((stored) => {
        if (!active) return;
        setState({
          draft: stored
            ? { ...emptyClientTransferDraft, ...stored }
            : emptyClientTransferDraft,
          eventId,
          isHydrated: true
        });
        hydratedEvent.current = eventId;
      })
      .catch(() => {
        if (!active) return;
        setState({
          draft: emptyClientTransferDraft,
          eventId,
          isHydrated: true
        });
        hydratedEvent.current = eventId;
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  useEffect(() => {
    if (!isHydrated || hydratedEvent.current !== eventId) return;
    const timer = setTimeout(() => {
      void privateCache.set(eventId, "client-transfer-draft", draft);
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, eventId, isHydrated]);

  const clear = useCallback(async () => {
    setState({
      draft: emptyClientTransferDraft,
      eventId,
      isHydrated: true
    });
    await privateCache.remove(eventId, "client-transfer-draft");
  }, [eventId]);

  return { clear, draft, isHydrated, setDraft };
}
