import { describe, it, expect } from "vitest";
import {
  evaluateAvailability,
  MINUTES_PER_DAY,
  MAX_BOOKING_MINUTES,
} from "@/services/availability";
import type { Room, Booking } from "@/types";
import { sampleRooms, sampleBookings } from "@/data/sampleData";

// Shared fixtures mirror time.test.ts so both layers can be compared.

/** Fixed "now" = 10:15 AM → 615 minutes, matching App.tsx */
const CURRENT_MIN = 615;

const openRoom: Room = {
  id: "r1",
  name: "Test Room",
  building: "Building A",
  capacity: 30,
  blocked: false,
};

const blockedRoom: Room = {
  ...openRoom,
  id: "r2",
  name: "Blocked Room",
  blocked: true,
};

const bookings: Booking[] = [
  { id: "b1", roomId: "r1", start: 540, end: 600, title: "Morning Class", bookedBy: "Prof A" },
  { id: "b2", roomId: "r1", start: 720, end: 780, title: "Afternoon Lab", bookedBy: "Prof B" },
  { id: "b3", roomId: "r1", start: 900, end: 960, title: "Office Hours", bookedBy: "Prof A" },
  { id: "b4", roomId: "r9", start: 660, end: 720, title: "Other Room Class", bookedBy: "Prof C" },
];

function cloneBookings(arr: Booking[] = bookings): Booking[] {
  return arr.map((b) => ({ ...b }));
}

// ─── Constants ───────────────────────────────────────────────────

describe("availability engine — constants", () => {
  it("exposes MINUTES_PER_DAY = 1440", () => {
    expect(MINUTES_PER_DAY).toBe(1440);
  });
  it("exposes MAX_BOOKING_MINUTES = 120", () => {
    expect(MAX_BOOKING_MINUTES).toBe(120);
  });
});

// ─── AC1: interval validation ────────────────────────────────────

describe("evaluateAvailability — AC1: interval validation", () => {
  it("accepts a valid interval within bounds and after current time", () => {
    const d = evaluateAvailability(openRoom, 660, 720, CURRENT_MIN, bookings);
    expect(d.available).toBe(true);
    expect(d.reasonCode).toBeNull();
  });

  it("rejects when start < 0 with OUT_OF_RANGE", () => {
    const d = evaluateAvailability(openRoom, -30, 60, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("OUT_OF_RANGE");
  });

  it("rejects when end > 1440 with OUT_OF_RANGE", () => {
    const d = evaluateAvailability(openRoom, 1380, 1500, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("OUT_OF_RANGE");
  });

  it("rejects when start === end with ZERO_OR_REVERSED", () => {
    const d = evaluateAvailability(openRoom, 660, 660, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("ZERO_OR_REVERSED");
  });

  it("rejects when start > end with ZERO_OR_REVERSED", () => {
    const d = evaluateAvailability(openRoom, 780, 720, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("ZERO_OR_REVERSED");
  });

  it("rejects when start equals current time with START_AFTER_NOW", () => {
    const d = evaluateAvailability(openRoom, 615, 660, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("START_AFTER_NOW");
  });

  it("rejects when start is before current time with START_AFTER_NOW", () => {
    const d = evaluateAvailability(openRoom, 480, 540, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("START_AFTER_NOW");
  });

  it("accepts boundary: start = 0, end = 1, current = -1", () => {
    const d = evaluateAvailability(openRoom, 0, 1, -1, []);
    expect(d.available).toBe(true);
    expect(d.reasonCode).toBeNull();
  });

  it("accepts boundary: end = 1440 exactly", () => {
    const d = evaluateAvailability(openRoom, 1380, 1440, CURRENT_MIN, bookings);
    expect(d.available).toBe(true);
    expect(d.reasonCode).toBeNull();
  });

  it("rejects NaN start with OUT_OF_RANGE", () => {
    const d = evaluateAvailability(openRoom, NaN, 720, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("OUT_OF_RANGE");
  });

  it("rejects Infinity start with OUT_OF_RANGE", () => {
    const d = evaluateAvailability(openRoom, Infinity, 720, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("OUT_OF_RANGE");
  });
});

// ─── AC2: 120-minute limit ───────────────────────────────────────

describe("evaluateAvailability — AC2: 120-minute limit", () => {
  it("accepts a booking of exactly 120 minutes", () => {
    const d = evaluateAvailability(openRoom, 960, 1080, CURRENT_MIN, bookings);
    expect(d.available).toBe(true);
  });

  it("rejects a booking of 121 minutes with TOO_LONG", () => {
    const d = evaluateAvailability(openRoom, 960, 1081, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("TOO_LONG");
    expect(d.duration).toBe(121);
  });

  it("rejects a booking of 180 minutes with TOO_LONG", () => {
    const d = evaluateAvailability(openRoom, 960, 1140, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("TOO_LONG");
    expect(d.duration).toBe(180);
  });
});

// ─── AC3: blocked rooms ──────────────────────────────────────────

describe("evaluateAvailability — AC3: blocked rooms", () => {
  it("rejects a blocked room with ROOM_BLOCKED even with a valid interval", () => {
    const d = evaluateAvailability(blockedRoom, 660, 720, CURRENT_MIN, []);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("ROOM_BLOCKED");
  });

  it("ROOM_BLOCKED takes precedence over OVERLAP when both apply", () => {
    // blocked room that would also overlap a booking
    const d = evaluateAvailability(blockedRoom, 720, 780, CURRENT_MIN, bookings);
    expect(d.reasonCode).toBe("ROOM_BLOCKED");
  });
});

// ─── AC4: overlap detection ──────────────────────────────────────

describe("evaluateAvailability — AC4: overlap detection", () => {
  it("rejects when candidate fully inside an existing booking with OVERLAP", () => {
    const d = evaluateAvailability(openRoom, 730, 760, CURRENT_MIN, bookings);
    expect(d.available).toBe(false);
    expect(d.reasonCode).toBe("OVERLAP");
    expect(d.conflict?.title).toBe("Afternoon Lab");
  });

  it("rejects partial overlap at the start of an existing booking", () => {
    const d = evaluateAvailability(openRoom, 700, 740, CURRENT_MIN, bookings);
    expect(d.reasonCode).toBe("OVERLAP");
  });

  it("rejects partial overlap at the end of an existing booking", () => {
    const d = evaluateAvailability(openRoom, 760, 800, CURRENT_MIN, bookings);
    expect(d.reasonCode).toBe("OVERLAP");
  });

  it("rejects when candidate fully encloses an existing booking", () => {
    const d = evaluateAvailability(openRoom, 550, 650, 500, bookings);
    expect(d.reasonCode).toBe("OVERLAP");
    expect(d.conflict?.title).toBe("Morning Class");
  });

  it("allows touching endpoints: candidate ends where a booking starts", () => {
    const d = evaluateAvailability(openRoom, 660, 720, CURRENT_MIN, bookings);
    expect(d.available).toBe(true);
  });

  it("allows touching endpoints: candidate starts where a booking ends", () => {
    const d = evaluateAvailability(openRoom, 780, 840, CURRENT_MIN, bookings);
    expect(d.available).toBe(true);
  });

  it("ignores bookings in other rooms", () => {
    const d = evaluateAvailability(openRoom, 660, 720, CURRENT_MIN, [
      { id: "b4", roomId: "r9", start: 660, end: 720, title: "Other", bookedBy: "X" },
    ]);
    expect(d.available).toBe(true);
  });
});

// ─── AC5: read-only / no mutation ────────────────────────────────

describe("evaluateAvailability — AC5: bookings data unchanged", () => {
  it("does not mutate the bookings array (shallow)", () => {
    const before = cloneBookings();
    evaluateAvailability(openRoom, 660, 720, CURRENT_MIN, bookings);
    expect(bookings).toEqual(before);
  });

  it("does not mutate individual booking objects", () => {
    const before = cloneBookings();
    evaluateAvailability(openRoom, 730, 760, CURRENT_MIN, bookings);
    bookings.forEach((b, i) => expect(b).toEqual(before[i]));
  });

  it("does not mutate sample data", () => {
    const before = cloneBookings(sampleBookings);
    evaluateAvailability(sampleRooms[0], 660, 720, CURRENT_MIN, sampleBookings);
    expect(sampleBookings).toEqual(before);
  });

  it("does not reorder an intentionally unsorted bookings array", () => {
    const unsorted: Booking[] = [
      { id: "b3", roomId: "r1", start: 900, end: 960, title: "Office Hours", bookedBy: "Prof A" },
      { id: "b1", roomId: "r1", start: 540, end: 600, title: "Morning Class", bookedBy: "Prof A" },
      { id: "b2", roomId: "r1", start: 720, end: 780, title: "Afternoon Lab", bookedBy: "Prof B" },
    ];
    const before = unsorted.map((b) => ({ ...b }));
    evaluateAvailability(openRoom, 660, 720, CURRENT_MIN, unsorted);
    expect(unsorted).toEqual(before);
  });
});

// ─── Decision shape ─────────────────────────────────────────────

describe("evaluateAvailability — decision shape", () => {
  it("returns the availability boolean and a null reasonCode when available", () => {
    const d = evaluateAvailability(openRoom, 660, 720, CURRENT_MIN, bookings);
    expect(d.available).toBe(true);
    expect(d.reasonCode).toBeNull();
    expect(d.conflict).toBeNull();
    expect(d.currentMin).toBe(CURRENT_MIN);
    expect(d.duration).toBe(60);
  });

  it("returns the conflict booking when OVERLAP", () => {
    const d = evaluateAvailability(openRoom, 730, 760, CURRENT_MIN, bookings);
    expect(d.conflict).not.toBeNull();
    expect(d.conflict?.id).toBe("b2");
  });
});

// ─── Integration with sample fixtures ───────────────────────────

describe("evaluateAvailability — sample fixtures at 10:15", () => {
  const r1 = sampleRooms[0];
  const r4 = sampleRooms[3];

  it("rejects a past time on r1 with START_AFTER_NOW", () => {
    const d = evaluateAvailability(r1, 540, 570, CURRENT_MIN, sampleBookings);
    expect(d.reasonCode).toBe("START_AFTER_NOW");
  });

  it("accepts a valid slot on r1 between Physics Lab and Office Hours", () => {
    const d = evaluateAvailability(r1, 780, 840, CURRENT_MIN, sampleBookings);
    expect(d.available).toBe(true);
  });

  it("rejects blocked room r4 with ROOM_BLOCKED", () => {
    const d = evaluateAvailability(r4, 660, 720, CURRENT_MIN, sampleBookings);
    expect(d.reasonCode).toBe("ROOM_BLOCKED");
  });

  it("rejects a 3-hour request on r1 with TOO_LONG", () => {
    const d = evaluateAvailability(r1, 960, 1140, CURRENT_MIN, sampleBookings);
    expect(d.reasonCode).toBe("TOO_LONG");
  });
});
