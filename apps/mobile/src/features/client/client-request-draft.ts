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

export function composeLocalDateTime(date: string, time: string) {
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
  const value = new Date(year, month - 1, day, hour, minute, 0, 0);
  if (
    value.getFullYear() !== year ||
    value.getMonth() !== month - 1 ||
    value.getDate() !== day ||
    value.getHours() !== hour ||
    value.getMinutes() !== minute
  ) {
    return null;
  }
  return value.toISOString();
}

export function useClientTransferDraft(eventId: string) {
  const [state, setState] = useState(() => ({
    draft: emptyClientTransferDraft,
    eventId
  }));
  const hydratedEvent = useRef<string | null>(null);
  const draft =
    state.eventId === eventId ? state.draft : emptyClientTransferDraft;

  const setDraft = useCallback<Dispatch<SetStateAction<ClientTransferDraft>>>(
    (next) => {
      setState((currentState) => {
        const currentDraft =
          currentState.eventId === eventId
            ? currentState.draft
            : emptyClientTransferDraft;
        return {
          draft: typeof next === "function" ? next(currentDraft) : next,
          eventId
        };
      });
    },
    [eventId]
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
          eventId
        });
        hydratedEvent.current = eventId;
      })
      .catch(() => {
        hydratedEvent.current = eventId;
      });
    return () => {
      active = false;
    };
  }, [eventId]);

  useEffect(() => {
    if (hydratedEvent.current !== eventId) return;
    const timer = setTimeout(() => {
      void privateCache.set(eventId, "client-transfer-draft", draft);
    }, 350);
    return () => clearTimeout(timer);
  }, [draft, eventId]);

  const clear = useCallback(async () => {
    setState({ draft: emptyClientTransferDraft, eventId });
    await privateCache.remove(eventId, "client-transfer-draft");
  }, [eventId]);

  return { clear, draft, setDraft };
}
