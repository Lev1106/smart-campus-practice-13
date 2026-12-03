import { describe, it, expect, beforeAll } from "vitest";
import { checkAvailability } from "@/utils/time";
import { evaluateAvailability, type ReasonCode } from "@/services/availability";
import { sampleRooms, sampleBookings } from "@/data/sampleData";
import type { Booking, Room } from "@/types";

/**
 * Regression: 121-minute request (branch fix/duration-feedback).
 *
 * The plain 121-minute case (r1 960–1081, no conflicts) is already covered in
 * time.test.ts, availability.test.ts and contract.test.ts (T5). This suite does
 * NOT repeat it. Instead it pins the duration boundary (0 / 120 / 121 min)
 * where it meets the other rules — overlap, blocked room, adjacent intervals —
 * which no existing test combines, and checks the bookings stay unchanged.
 *
 * Fictional sample data, demo "now" = 10:15 AM (615 min), as in App.tsx.
 */

const CURRENT_MIN = 615;
const r1 = sampleRooms[0]; // Engineering Hall 101 — open; Physics Lab 720–780, Office Hours 900–960
const r4 = sampleRooms[3]; // Business Center 305 — blocked

const MSG_121 =
  "This room can only be booked for up to 2 hours at a time. Your requested duration is 2 hr 1 min (121 min), which is 1 min over the limit. Please shorten your booking to 120 minutes or less.";

interface Case {
  id: string;
  label: string;
  room: Room;
  start: number;
  end: number;
  duration: number;
  available: boolean;
  reasonCode: ReasonCode | null;
  reason?: string;
}

const cases: Case[] = [
  {
    id: "D1",
    label: "0 min on a blocked room → ZERO_OR_REVERSED wins over ROOM_BLOCKED",
    room: r4, start: 660, end: 660, duration: 0,
    available: false, reasonCode: "ZERO_OR_REVERSED",
    reason: "Start time must be earlier than end time.",
  },
  {
    id: "D2",
    label: "120 min adjacent on both sides (Physics Lab end 780 → Office Hours start 900) → available",
    room: r1, start: 780, end: 900, duration: 120,
    available: true, reasonCode: null,
  },
  {
    id: "D3",
    label: "121 min running 1 min into Office Hours (780–901) → TOO_LONG, not OVERLAP",
    room: r1, start: 780, end: 901, duration: 121,
    available: false, reasonCode: "TOO_LONG", reason: MSG_121,
  },
  {
    id: "D4",
    label: "121 min starting 1 min inside Physics Lab (779–900) → TOO_LONG, not OVERLAP",
    room: r1, start: 779, end: 900, duration: 121,
    available: false, reasonCode: "TOO_LONG", reason: MSG_121,
  },
  {
    id: "D5",
    label: "121 min on a blocked room (660–781) → TOO_LONG wins over ROOM_BLOCKED",
    room: r4, start: 660, end: 781, duration: 121,
    available: false, reasonCode: "TOO_LONG", reason: MSG_121,
  },
  {
    id: "D6",
    label: "120 min covering Physics Lab (720–840) → OVERLAP still detected at the limit",
    room: r1, start: 720, end: 840, duration: 120,
    available: false, reasonCode: "OVERLAP",
    reason: 'Overlaps with "Physics Lab" (12:00 PM – 1:00 PM).',
  },
  {
    id: "D7",
    label: "120 min on a blocked room (660–780) → ROOM_BLOCKED still detected at the limit",
    room: r4, start: 660, end: 780, duration: 120,
    available: false, reasonCode: "ROOM_BLOCKED",
    reason: "This room is currently blocked and unavailable for booking.",
  },
];

describe("Regression — 121-minute request vs overlap, blocked and adjacent rules", () => {
  // Deep snapshot + object identities taken before any check in this suite.
  let before: Booking[];
  let refs: Booking[];

  beforeAll(() => {
    before = sampleBookings.map((b) => ({ ...b }));
    refs = [...sampleBookings];
  });

  it.each(cases)("$id: $label", (c) => {
    const d = evaluateAvailability(c.room, c.start, c.end, CURRENT_MIN, sampleBookings);
    expect(d.duration).toBe(c.duration);
    expect(d.available).toBe(c.available);
    expect(d.reasonCode).toBe(c.reasonCode);

    const res = checkAvailability(c.room, c.start, c.end, CURRENT_MIN, sampleBookings);
    if (c.available) {
      expect(res).toEqual({ status: "available" });
    } else {
      expect(res).toEqual({ status: "unavailable", reason: c.reason });
    }
  });

  // Runs after D1–D7 (Vitest runs tests in a file sequentially, in order).
  it("D8: existing bookings unchanged after D1–D7 (values, order, object identity)", () => {
    expect(sampleBookings).toEqual(before);
    expect(sampleBookings).toHaveLength(9);
    sampleBookings.forEach((b, i) => expect(b).toBe(refs[i]));
  });
});
