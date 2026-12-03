import type { Booking, Room } from "@/types";

/**
 * Deterministic booking-rule engine.
 *
 * This module contains ONLY the rules that decide whether a room is available
 * (time bounds, duration cap, blocked flag, overlap). It intentionally has no
 * knowledge of how results are formatted or shown to the user — that is the
 * job of the presentation layer in `@/utils/time` (`checkAvailability`) and
 * the React components. Everything here is a pure function of its inputs.
 */

/** Length of a full day in minutes (00:00 to 24:00). */
export const MINUTES_PER_DAY = 1440;

/** Longest allowed booking in minutes (AC2). */
export const MAX_BOOKING_MINUTES = 120;

/**
 * Stable reason codes for the six acceptance criteria. The presentation layer
 * maps each code to the exact human-readable message required by AC1–AC6.
 */
export type ReasonCode =
  | "OUT_OF_RANGE" // AC1: non-finite, start < 0, or end > 1440
  | "ZERO_OR_REVERSED" // AC1: start >= end
  | "START_AFTER_NOW" // AC1: start not strictly after current time
  | "TOO_LONG" // AC2: duration > 120 min
  | "ROOM_BLOCKED" // AC3: room.blocked === true
  | "OVERLAP"; // AC4: half-open overlap with an existing booking

export interface AvailabilityDecision {
  /** The availability boolean required by the contract. */
  available: boolean;
  /** The reason code required by the contract (null when available). */
  reasonCode: ReasonCode | null;
  /** Raw context the presentation layer needs to format a message. */
  currentMin: number;
  duration: number;
  conflict: Booking | null;
}

/**
 * Evaluate the booking rules WITHOUT mutating `bookings` (AC5) and WITHOUT any
 * formatting. Checks run in a fixed precedence order so the reason code is
 * deterministic when multiple rules could apply:
 *   1. OUT_OF_RANGE   2. ZERO_OR_REVERSED   3. START_AFTER_NOW
 *   4. TOO_LONG       5. ROOM_BLOCKED       6. OVERLAP
 */
export function evaluateAvailability(
  room: Room,
  startMin: number,
  endMin: number,
  currentMin: number,
  bookings: Booking[]
): AvailabilityDecision {
  const duration = endMin - startMin;
  const ctx = { currentMin, duration, conflict: null as Booking | null };

  if (!Number.isFinite(startMin) || !Number.isFinite(endMin)) {
    return { available: false, reasonCode: "OUT_OF_RANGE", ...ctx };
  }
  if (startMin < 0 || endMin > MINUTES_PER_DAY) {
    return { available: false, reasonCode: "OUT_OF_RANGE", ...ctx };
  }
  if (startMin >= endMin) {
    return { available: false, reasonCode: "ZERO_OR_REVERSED", ...ctx };
  }
  if (startMin <= currentMin) {
    return { available: false, reasonCode: "START_AFTER_NOW", ...ctx };
  }
  if (duration > MAX_BOOKING_MINUTES) {
    return { available: false, reasonCode: "TOO_LONG", ...ctx };
  }
  if (room.blocked) {
    return { available: false, reasonCode: "ROOM_BLOCKED", ...ctx };
  }

  // AC4: half-open overlap — touching endpoints are allowed.
  const conflict =
    bookings
      .filter((b) => b.roomId === room.id)
      .find((b) => startMin < b.end && endMin > b.start) ?? null;

  if (conflict) {
    return { available: false, reasonCode: "OVERLAP", ...ctx, conflict };
  }

  return { available: true, reasonCode: null, ...ctx };
}
