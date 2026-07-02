import { NextResponse, type NextRequest } from "next/server";

import {
  activeEventCookieName,
  dashboardPathForEventRole,
  getActiveEventCookieOptions,
  getEventAccessForUser
} from "@/features/event-context/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export async function GET(request: NextRequest) {
  const eventId = request.nextUrl.searchParams.get("eventId");
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return NextResponse.redirect(new URL("/login", request.url));
  }

  if (!eventId) {
    return NextResponse.redirect(new URL("/select-event", request.url));
  }

  const access = await getEventAccessForUser(user.id, eventId);

  if (!access) {
    return NextResponse.redirect(
      new URL("/select-event?error=unavailable", request.url)
    );
  }

  const response = NextResponse.redirect(
    new URL(dashboardPathForEventRole(access.role), request.url)
  );
  response.cookies.set(
    activeEventCookieName,
    access.event.id,
    getActiveEventCookieOptions()
  );

  return response;
}
