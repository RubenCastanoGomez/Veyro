import type { DriverShiftStatus } from "@/types/domain";

export type DriverShiftMetricInput = {
  driverId: string;
  endedAt: string | null;
  id: string;
  startedAt: string;
  status: DriverShiftStatus;
};

export type DriverShiftMetricRow = DriverShiftMetricInput & {
  durationSeconds: number;
  driverLabel: string;
};

export type DriverShiftMetrics = {
  activeShiftsCount: number;
  averageShiftDurationTodaySeconds: number | null;
  driversOffShiftCount: number;
  driversOnShiftCount: number;
  longestActiveShiftSeconds: number | null;
  recentShifts: DriverShiftMetricRow[];
  totalDriverHoursToday: number;
};

type ZonedParts = {
  day: number;
  month: number;
  year: number;
};

function getZonedDateParts(value: Date, timeZone: string): ZonedParts {
  const parts = new Intl.DateTimeFormat("en-US", {
    day: "2-digit",
    month: "2-digit",
    timeZone,
    year: "numeric"
  }).formatToParts(value);
  const byType = new Map(parts.map((part) => [part.type, part.value]));

  return {
    day: Number(byType.get("day")),
    month: Number(byType.get("month")),
    year: Number(byType.get("year"))
  };
}

function getTimeZoneOffsetMilliseconds(value: Date, timeZone: string) {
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
  const byType = new Map(parts.map((part) => [part.type, part.value]));
  const renderedAsUtc = Date.UTC(
    Number(byType.get("year")),
    Number(byType.get("month")) - 1,
    Number(byType.get("day")),
    Number(byType.get("hour")),
    Number(byType.get("minute")),
    Number(byType.get("second"))
  );

  return renderedAsUtc - value.getTime();
}

function zonedMidnightToUtc(parts: ZonedParts, timeZone: string) {
  const localMidnight = Date.UTC(parts.year, parts.month - 1, parts.day);
  let result = localMidnight;

  for (let iteration = 0; iteration < 2; iteration += 1) {
    result =
      localMidnight - getTimeZoneOffsetMilliseconds(new Date(result), timeZone);
  }

  return result;
}

export function getEventDayBounds(now: Date, timeZone: string) {
  const today = getZonedDateParts(now, timeZone);
  const tomorrowDate = new Date(
    Date.UTC(today.year, today.month - 1, today.day + 1)
  );
  const tomorrow: ZonedParts = {
    day: tomorrowDate.getUTCDate(),
    month: tomorrowDate.getUTCMonth() + 1,
    year: tomorrowDate.getUTCFullYear()
  };

  return {
    end: new Date(zonedMidnightToUtc(tomorrow, timeZone)),
    start: new Date(zonedMidnightToUtc(today, timeZone))
  };
}

function getShiftDurationSeconds(shift: DriverShiftMetricInput, now: Date) {
  const start = new Date(shift.startedAt).getTime();
  const end = shift.endedAt ? new Date(shift.endedAt).getTime() : now.getTime();

  return Math.max(0, Math.floor((end - start) / 1000));
}

export function buildDriverShiftMetrics({
  driverLabels,
  driversCount,
  now = new Date(),
  shifts,
  timeZone
}: {
  driverLabels: Map<string, string>;
  driversCount: number;
  now?: Date;
  shifts: DriverShiftMetricInput[];
  timeZone: string;
}): DriverShiftMetrics {
  const activeShifts = shifts.filter((shift) => shift.status === "active");
  const activeDriverIds = new Set(activeShifts.map((shift) => shift.driverId));
  const bounds = getEventDayBounds(now, timeZone);
  let workedTodaySeconds = 0;
  const completedTodayDurations: number[] = [];

  for (const shift of shifts) {
    const startedAt = new Date(shift.startedAt).getTime();
    const endedAt = shift.endedAt
      ? new Date(shift.endedAt).getTime()
      : now.getTime();
    const overlapStart = Math.max(startedAt, bounds.start.getTime());
    const overlapEnd = Math.min(endedAt, bounds.end.getTime());

    if (overlapEnd > overlapStart) {
      workedTodaySeconds += Math.floor((overlapEnd - overlapStart) / 1000);
    }

    if (
      shift.status === "completed" &&
      shift.endedAt &&
      endedAt >= bounds.start.getTime() &&
      endedAt < bounds.end.getTime()
    ) {
      completedTodayDurations.push(getShiftDurationSeconds(shift, now));
    }
  }

  const activeDurations = activeShifts.map((shift) =>
    getShiftDurationSeconds(shift, now)
  );
  const recentShifts = [...shifts]
    .sort(
      (first, second) =>
        new Date(second.startedAt).getTime() -
        new Date(first.startedAt).getTime()
    )
    .slice(0, 10)
    .map((shift) => ({
      ...shift,
      driverLabel:
        driverLabels.get(shift.driverId) ?? `${shift.driverId.slice(0, 8)}...`,
      durationSeconds: getShiftDurationSeconds(shift, now)
    }));

  return {
    activeShiftsCount: activeShifts.length,
    averageShiftDurationTodaySeconds:
      completedTodayDurations.length > 0
        ? completedTodayDurations.reduce((total, value) => total + value, 0) /
          completedTodayDurations.length
        : null,
    driversOffShiftCount: Math.max(0, driversCount - activeDriverIds.size),
    driversOnShiftCount: activeDriverIds.size,
    longestActiveShiftSeconds:
      activeDurations.length > 0 ? Math.max(...activeDurations) : null,
    recentShifts,
    totalDriverHoursToday: workedTodaySeconds / 3600
  };
}
