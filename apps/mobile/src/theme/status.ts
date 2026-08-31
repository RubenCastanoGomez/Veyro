export type StatusTone = "neutral" | "info" | "positive" | "warning" | "danger";

const tones: Record<string, StatusTone> = {
  pending: "neutral",
  requested: "neutral",
  assigning: "info",
  assigned: "info",
  confirmed: "info",
  driver_assigned: "info",
  driver_en_route: "info",
  en_route: "info",
  driver_on_the_way: "info",
  driver_arrived: "positive",
  driver_ready: "positive",
  arrived: "positive",
  passenger_on_board: "info",
  in_progress: "info",
  completed: "positive",
  resolved: "positive",
  active: "positive",
  attention_required: "warning",
  needs_attention: "warning",
  open: "warning",
  under_review: "warning",
  stale: "warning",
  rejected: "danger",
  cancelled: "neutral",
  dismissed: "neutral",
  offline: "neutral",
  fresh: "positive",
  incident: "danger",
  available: "positive",
  standby: "neutral",
  break: "neutral",
  en_route_to_pickup: "info",
  waiting_for_passenger: "positive",
  transporting: "info",
  shuttle_rotation: "info",
  off_shift: "neutral"
};

export function getStatusTone(status: string): StatusTone {
  return tones[status] ?? "neutral";
}
