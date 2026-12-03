import type { Booking, CheckResult, Room } from "@/types";
import {
  evaluateAvailability,
  MINUTES_PER_DAY,
  MAX_BOOKING_MINUTES,
} from "@/services/availability";

// Re-exported so existing imports from "@/utils/time" keep working; the single
// source of truth for these constants now lives in the rules engine.
export { MINUTES_PER_DAY, MAX_BOOKING_MINUTES };

/** "14:30" → 870 */
export function timeStringToMinutes(time: string): number {
  const [h, m] = time.split(":").map(Number);
  return h * 60 + m;
}

/** 870 → "14:30" */
export function minutesToTimeString(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** 870 → "2:30 PM" */
export function minutesToDisplay(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const period = h >= 12 ? "PM" : "AM";
  const displayH = h === 0 ? 12 : h > 12 ? h - 12 : h;
  return `${displayH}:${String(m).padStart(2, "0")} ${period}`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  if (h === 0) return `${m} min`;
  if (m === 0) return `${h} hr`;
  return `${h} hr ${m} min`;
}

/**
 * Presentation wrapper around the deterministic rules engine in
 * `@/services/availability`. It preserves the exact reason strings the UI and
 * tests already rely on, while the rules themselves live in a dependency-free
 * pure module. Does NOT mutate `bookings` (AC5) — the engine is read-only.
 */
export function checkAvailability(
  room: Room,
  startMin: number,
  endMin: number,
  currentMin: number,
  bookings: Booking[]
): CheckResult {
  const decision = evaluateAvailability(
    room,
    startMin,
    endMin,
    currentMin,
    bookings
  );

  if (decision.available) {
    return { status: "available" };
  }

  const reason = formatReason(decision, currentMin);
  return { status: "unavailable", reason };
}

/** Maps a deterministic reason code to the human-readable message per AC1–AC6. */
function formatReason(
  decision: ReturnType<typeof evaluateAvailability>,
  currentMin: number
): string {
  switch (decision.reasonCode) {
    case "OUT_OF_RANGE":
      return "Times must be between 00:00 and 24:00.";
    case "ZERO_OR_REVERSED":
      return "Start time must be earlier than end time.";
    case "START_AFTER_NOW":
      return `Start time must be after the current time (${minutesToDisplay(currentMin)}).`;
    case "TOO_LONG": {
      const limit = MAX_BOOKING_MINUTES;
      const hours = limit / 60;
      const limitText = limit % 60 === 0
        ? `${hours} ${hours === 1 ? "hour" : "hours"}`
        : `${limit} minutes`;
      return `This room can only be booked for up to ${limitText} at a time. Your requested duration is ${formatDuration(decision.duration)} (${decision.duration} min), which is ${decision.duration - limit} min over the limit. Please shorten your booking to ${limit} minutes or less.`;
    }
    case "ROOM_BLOCKED":
      return "This room is currently blocked and unavailable for booking.";
    case "OVERLAP": {
      const c = decision.conflict;
      return `Overlaps with "${c!.title}" (${minutesToDisplay(c!.start)} – ${minutesToDisplay(c!.end)}).`;
    }
    default:
      return "This room is unavailable.";
  }
}
