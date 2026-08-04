import { Redirect } from "expo-router";

import { useAuth } from "@mobile/features/auth";
import {
  EventSelectionScreen,
  useActiveEvent
} from "@mobile/features/event-context";

export default function SelectEventRoute() {
  const auth = useAuth();
  const event = useActiveEvent();

  if (auth.status === "unauthenticated") {
    return <Redirect href="/(auth)/login" />;
  }

  if (auth.status !== "authenticated") {
    return <Redirect href="/bootstrap" />;
  }

  if (event.status === "ready") {
    return <Redirect href="/bootstrap" />;
  }

  if (event.status === "offline") {
    return <Redirect href="/offline" />;
  }

  return <EventSelectionScreen />;
}
