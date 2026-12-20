---
name: frontend-screen
description: Step-by-step checklist for building Next.js App Router screens in frontend/ following CM-PROJ-016 architecture.
---

# Frontend Screen Checklist (`frontend/src/`)

1. **API & Formatters:** Use `lib/api.ts` (`credentials: 'include'`, `NEXT_PUBLIC_API_URL`) and `lib/formatters.ts` (paise -> `₹`). Never use floats for money.
2. **4 Required States:**
   - **Loading:** Skeleton or spinner.
   - **Empty:** Clear message (e.g., `"No orders yet"`) + next action.
   - **Error:** Recoverable message + **Retry** button.
   - **Populated:** Search, filters, detail view, responsive layout (tablet-first for `/kitchen`).
3. **Real-Time Sync:** Use `hooks/useSocket.ts` with **5s polling fallback** and a `"Reconnecting…"` banner when disconnected. Announce waiter toasts with `aria-live`.
4. **UI & Accessibility (WCAG 2.2):** Reuse `Button`, `Modal`, `DataTable`, `StatusBadge` (color + text/icon), `EmptyState`, `ErrorBanner`. Visible `<label>`, 4.5:1 contrast, keyboard focus.
5. **UX Guards:** Disable unavailable menu items in `/orders` (and handle `409 ITEM_UNAVAILABLE` gracefully). Check split totals equal bill total before payment.
6. **Test:** Add React Testing Library tests for forms, empty state, and error/retry state.

