import { describe, it, expect } from "vitest";
import { checkAvailability } from "@/utils/time";
import { evaluateAvailability } from "@/services/availability";
import { sampleRooms, sampleBookings } from "@/data/sampleData";
import type { Booking } from "@/types";

/**
 * Eight contract tests (T1–T8) run against the EXISTING Smart Campus checker
 * using the fictional sample data and the fixed demo "now" of 10:15 AM (615 min).
 * Each test asserts both the presentation output (checkAvailability) and the
 * deterministic engine output (evaluateAvailability) so reason codes are visible.
 */

const CURRENT_MIN = 615; // 10:15 AM — matches App.tsx demo time
const r1 = sampleRooms[0]; // Engineering Hall 101 — not blocked
const r4 = sampleRooms[3]; // Business Center 305 — blocked

function snapshot(arr: Booking[]): Booking[] {
  return arr.map((b) => ({ ...b }));
}

describe("Smart Campus contract — T1–T8 (fictional data, now = 10:15 AM)", () => {
  // T1: free interval — r1 11:00–12:00 (660–720), no overlap, valid.
  it("T1: free interval on r1 (660–720) is available", () => {
    const expected = { available: true, reasonCode: null };
    const actual = evaluateAvailability(r1, 660, 720, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    const res = checkAvailability(r1, 660, 720, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("available");
  });

  // T2: booking overlap — r1 12:10–12:40 (730–760) inside Physics Lab (720–780).
  it("T2: overlap with Physics Lab (730–760) is unavailable / OVERLAP", () => {
    const expected = { available: false, reasonCode: "OVERLAP" as const };
    const actual = evaluateAvailability(r1, 730, 760, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    expect(actual.conflict?.title).toBe("Physics Lab");
    const res = checkAvailability(r1, 730, 760, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("unavailable");
    if (res.status === "unavailable") {
      expect(res.reason).toBe('Overlaps with "Physics Lab" (12:00 PM – 1:00 PM).');
    }
  });

  // T3: blocked room — r4 11:00–12:00 (660–720).
  it("T3: blocked room r4 (660–720) is unavailable / ROOM_BLOCKED", () => {
    const expected = { available: false, reasonCode: "ROOM_BLOCKED" as const };
    const actual = evaluateAvailability(r4, 660, 720, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    const res = checkAvailability(r4, 660, 720, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("unavailable");
    if (res.status === "unavailable") {
      expect(res.reason).toBe("This room is currently blocked and unavailable for booking.");
    }
  });

  // T4: zero duration — r1 11:00–11:00 (660–660).
  it("T4: zero duration (660–660) is unavailable / ZERO_OR_REVERSED", () => {
    const expected = { available: false, reasonCode: "ZERO_OR_REVERSED" as const };
    const actual = evaluateAvailability(r1, 660, 660, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    const res = checkAvailability(r1, 660, 660, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("unavailable");
    if (res.status === "unavailable") {
      expect(res.reason).toBe("Start time must be earlier than end time.");
    }
  });

  // T5: 121-minute duration — r1 16:00–18:01 (960–1081), no overlap, too long.
  it("T5: 121-minute duration (960–1081) is unavailable / TOO_LONG", () => {
    const expected = { available: false, reasonCode: "TOO_LONG" as const };
    const actual = evaluateAvailability(r1, 960, 1081, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    expect(actual.duration).toBe(121);
    const res = checkAvailability(r1, 960, 1081, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("unavailable");
    if (res.status === "unavailable") {
      expect(res.reason).toBe("This room can only be booked for up to 2 hours at a time. Your requested duration is 2 hr 1 min (121 min), which is 1 min over the limit. Please shorten your booking to 120 minutes or less.");
    }
  });

  // T6: past start time — r1 09:00–10:00 (540–600), start 540 ≤ 615.
  it("T6: past start time (540–600) is unavailable / START_AFTER_NOW", () => {
    const expected = { available: false, reasonCode: "START_AFTER_NOW" as const };
    const actual = evaluateAvailability(r1, 540, 600, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    const res = checkAvailability(r1, 540, 600, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("unavailable");
    if (res.status === "unavailable") {
      expect(res.reason).toBe("Start time must be after the current time (10:15 AM).");
    }
  });

  // T7: adjacent non-overlapping — r1 13:00–14:00 (780–840), touches Physics Lab end.
  it("T7: adjacent interval (780–840) touching Physics Lab end is available", () => {
    const expected = { available: true, reasonCode: null };
    const actual = evaluateAvailability(r1, 780, 840, CURRENT_MIN, sampleBookings);
    expect(actual.available).toBe(expected.available);
    expect(actual.reasonCode).toBe(expected.reasonCode);
    const res = checkAvailability(r1, 780, 840, CURRENT_MIN, sampleBookings);
    expect(res.status).toBe("available");
  });

  // T8: booking data unchanged after running the checks above.
  it("T8: sample bookings are unchanged after multiple checks", () => {
    const before = snapshot(sampleBookings);
    checkAvailability(r1, 660, 720, CURRENT_MIN, sampleBookings);
    checkAvailability(r1, 730, 760, CURRENT_MIN, sampleBookings);
    checkAvailability(r4, 660, 720, CURRENT_MIN, sampleBookings);
    checkAvailability(r1, 660, 660, CURRENT_MIN, sampleBookings);
    checkAvailability(r1, 960, 1081, CURRENT_MIN, sampleBookings);
    checkAvailability(r1, 540, 600, CURRENT_MIN, sampleBookings);
    checkAvailability(r1, 780, 840, CURRENT_MIN, sampleBookings);
    const after = snapshot(sampleBookings);
    expect(sampleBookings).toEqual(before);
    expect(after).toEqual(before);
    // length and order preserved
    expect(sampleBookings.length).toBe(before.length);
  });
});
