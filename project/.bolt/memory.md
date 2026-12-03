# Project memory

## Product intent & audience

- Room booking application: users book a room for a requested duration; duration limits apply (max 120 minutes per booking).
- Users interact with validation feedback when bookings exceed limits; clear, actionable error messaging matters.

## Brand personality & voice

- Validation messages favor a friendly-but-precise tone: state the rule in plain words, show the requested duration (human-readable + exact minutes), quantify how far over the limit, then give a clear action to fix it.
- Preference for user-explanatory wording over terse technical errors.

## Visual design & UX direction

- Error/validation messages follow a pattern: rule → requested duration → over-by amount → corrective action.
- Dynamic message content (e.g., over-by amount) is computed from the actual request, not hardcoded.

## Decisions, constraints & rationale

- Booking logic and duration rules are intentionally untouched when changing copy; validation message changes are presentation-layer only (separation of message text from rule enforcement).
- Tests assert validation messages word-for-word; any message change requires updating those test assertions.
- Test suite: 119 tests; production build is verified after changes.
- Architecture: Vite + React, Tailwind, lucide-react icons; presentation layer separated from booking logic (messages live in a distinct layer from rules).

## Open questions & assumptions

- Assumes 120 minutes is a fixed, intended business rule; limit value itself was not questioned.
- Exact test file(s) and message-location module names not yet memorized.