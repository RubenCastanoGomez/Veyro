"use server";

import { revalidatePath } from "next/cache";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { createSupabaseServerClient } from "@/lib/supabase/server";

import {
  activeEventCookieName,
  dashboardPathForEventRole,
  getActiveEventCookieOptions,
  getEventAccessForUser
} from "./server";

function firstFormValue(formData: FormData, key: string): string {
  const value = formData.get(key);

  return typeof value === "string" ? value : "";
}

export async function selectActiveEventAction(formData: FormData) {
  const eventId = firstFormValue(formData, "eventId");
  const supabase = await createSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    redirect("/login");
  }

  const access = await getEventAccessForUser(user.id, eventId);

  if (!access) {
    redirect("/select-event?error=unavailable");
  }

  const cookieStore = await cookies();
  cookieStore.set(
    activeEventCookieName,
    access.event.id,
    getActiveEventCookieOptions()
  );
  revalidatePath("/", "layout");
  redirect(dashboardPathForEventRole(access.role));
}
