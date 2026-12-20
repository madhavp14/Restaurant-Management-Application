# SKILLS.md — Engineering Standards & Patterns

This file defines the shared coding conventions and technical patterns for both **Frontend** and **Backend** teams.

---

## 1. Backend Standards (Node.js + Express + MongoDB)

### API Response Format
Every endpoint must return a consistent JSON envelope:

```json
// Success
{
  "success": true,
  "data": { ... },
  "message": "Optional status message"
}

// Error
{
  "success": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable explanation",
    "details": []
  }
}
```

### Standard HTTP Status Codes
- `200 OK` — Successful read/update
- `201 Created` — Successful resource creation
- `400 Bad Request` — Validation error, unavailable item ordered, or unreconciled bill split
- `401 Unauthorized` — Missing or invalid JWT token
- `403 Forbidden` — Valid user, wrong role for this action
- `404 Not Found` — Resource ID does not exist
- `409 Conflict` — Duplicate record or invalid state transition (e.g., seating an already occupied table)
- `500 Internal Server Error` — Unhandled server failure (never leak stack traces in production)

### Mongoose Schema Rules
- Always enable `{ timestamps: true }` (`createdAt`, `updatedAt`).
- Define explicit `enum` values for statuses (e.g., Table: `available | reserved | occupied | cleaning`).
- Store **money as integer minor units** (e.g., cents/paise) or fixed-precision numbers rounded to 2 decimals in service helpers to prevent floating-point drift during bill splitting.
- Include `statusHistory: [{ status, changedBy, changedAt, note }]` on `Ticket` and `Reservation`.

### Validation & Error Handling
- Use `express-validator` or `zod` middleware before controllers.
- Wrap async route handlers in a shared `asyncHandler` utility so errors flow to one centralized `errorHandler` middleware.

---

## 2. Frontend Standards (Next.js App Router)

### Component & State Patterns
- Build **reusable UI components** (`Button`, `Modal`, `StatusBadge`, `EmptyState`, `ErrorBanner`, `LoadingSpinner`) in `frontend/src/components/ui/`.
- Every data-fetching view must handle **4 states**:
  1. **Loading** (skeleton or spinner)
  2. **Empty** (clear message + primary action button)
  3. **Error** (recoverable retry button + readable message)
  4. **Populated** (search, filters, detail view)
- Never hardcode `http://localhost:5000` in components. Always use `process.env.NEXT_PUBLIC_API_URL` inside `frontend/src/lib/api.ts`.

### Role-Aware Navigation
Support the 4 target personas cleanly:
- **Diner:** Browse menu, view order/bill status
- **Waiter:** Floor/table map, reservations, create/update order tickets, settle/split bills
- **Kitchen Staff:** Kitchen Display System (KDS) queue & stage transitions
- **Manager:** Menu/modifiers CRUD, ingredients & stock, sales reports, user/role overview

---

## 3. Acceptance Test Checklist (Must Pass Before Merging to `main`)

1. **Unavailable Item Guard:** Attempting to add an unavailable/sold-out menu item to a ticket is blocked on both UI and API (`400 Bad Request`).
2. **Split Bill Reconciliation:** Splitting a bill (equal, by-item, or custom) must verify `sum(splits) === bill.totalAmount`. Reject mismatched splits.
3. **Kitchen -> Waiter Sync:** Updating a ticket/line stage in Kitchen Display (`preparing` -> `ready`) reflects on the Waiter dashboard without manual DB edits.
4. **Resilience & Access Control:**
   - Unauthenticated or unauthorized role requests return `401`/`403`.
   - Invalid form/API inputs show clear validation feedback.
   - Simulated network failure shows a recoverable error state without crashing the page.

