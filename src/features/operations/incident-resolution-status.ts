export function getDriverStatusAfterIncident(
  transferStatus: string | null | undefined
) {
  if (transferStatus === "driver_en_route") return "en_route_to_pickup";
  if (transferStatus === "driver_arrived") return "waiting";
  if (
    transferStatus === "passenger_on_board" ||
    transferStatus === "in_progress"
  ) {
    return "transporting";
  }
  if (transferStatus === "assigned" || transferStatus === "confirmed") {
    return "reserved";
  }
  return "available";
}
