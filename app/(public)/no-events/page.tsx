import { redirect } from "next/navigation";

export default function NoEventsPage() {
  redirect("/select-event");
}
