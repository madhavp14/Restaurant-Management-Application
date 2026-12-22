# Frontend Implementation Notes (Passline POS)

## Scope & Module Architecture

The frontend implements both the live service modules (Orders `/orders`, Kitchen Display `/kitchen`, Real-time Socket.io sync & waiter notifications, Billing & Split Checkout `/billing`) and the shared foundation & operations modules originally assigned to Kavya K (`/login`, `/dashboard`, `/menu`, `/tables`, `/reservations`, `/inventory`, `/reports`, `lib/api.ts`, `lib/formatters.ts`, `AuthContext`, `components/ui/*`).

All pages follow the Passline POS Framed Sheet Warm Stone standard documented in `frontend/DESIGN.md`.

### Key Architectural Decisions

1. **Design System Standard (`frontend/DESIGN.md`):**
   - Warm stone L-frame (`#F4F2EE`) for sidebar (`236px`) and top workspace bar (`48px`), paired with an inset white sheet (`#FFFFFF`) with `16px` corners and a `1px` `#E6E2DC` border.
   - `IBM Plex Sans` for interface copy and `IBM Plex Mono` (`tabular-nums`) for ticket codes, timers, and rupee totals.
   - Status indicators pair semantic hues with text labels and SVG glyphs across order, bill, table, reservation, and ingredient stock states.

2. **Shared API, Formatters & Auth Foundation:**
   - `src/lib/api.ts`: central HTTP client using `credentials: 'include'`, `NEXT_PUBLIC_API_URL`, `{ success, data, error }` envelope parsing, and typed `ApiClientError`. `src/lib/services/api-client.ts` delegates directly to `src/lib/api.ts`.
   - `src/lib/formatters.ts` & `src/lib/money.ts`: integer-paise formatting (`₹100.00 = 10000`), remainder-safe equal splitting (`splitPaiseEqually`), regex-based `parseRupeesToPaise` (no floating-point math), and date/time helpers.
   - `src/context/AuthContext.tsx`, `src/hooks/useAuth.ts`, `src/hooks/useFetch.ts`: `httpOnly` cookie session sync (`/api/auth/me`, `/api/auth/login`, `/api/auth/register`, `/api/auth/logout`) and reusable async fetch state hook.
   - `src/components/ui/`: accessible `Button`, `Modal`, `DataTable`, `StatusBadge`, `EmptyState`, and `ErrorBanner` components.

3. **Real-Time Socket.io & 5-Second Polling Fallback (`src/hooks/useSocket.ts`):**
   - Module-level ref-counted Socket.io singleton (`socket.io-client` with `withCredentials: true`) shared across routes.
   - Listens for `ticket:new` and `ticket:updated` events normalized via `normalizeTicketSocketPayload`.
   - Falls back to 5,000 ms polling and displays `ConnectionBanner` (`"Reconnecting…"`) when disconnected.

4. **Operations Modules (`/menu`, `/tables`, `/reservations`, `/inventory`, `/reports`):**
   - `/menu`: search, category & availability filtering, one-click sold-out toggle, full create/edit modal with dynamic `modifierGroups` and allergen tags.
   - `/tables`: status grid (`free`, `reserved`, `occupied`, `needs_cleaning`), inline status updates, and table creation modal.
   - `/reservations`: date & status filtering, booking modal with explicit `409` 90-minute overlap conflict handling, and `Seat Guest` / `Cancel` actions.
   - `/inventory`: stock table with `Low stock` threshold warnings, inline adjustment modal, and ingredient creation.
   - `/reports`: date range selector, revenue/order/average-check KPI strip, daily breakdown table, and top-selling item bars.

## Backend Integration Assumptions

All API calls target `NEXT_PUBLIC_API_URL` and parse `{ success, data, error }`:

| Area | Endpoints Expected |
|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Orders & Kitchen | `GET/POST /api/tickets`, `GET /api/tickets/:id`, `GET /api/kitchen`, `PATCH /api/kitchen/:id/status` |
| Billing & Payments | `GET /api/bills`, `GET /api/bills/:id`, `POST /api/bills/:id/split`, `POST /api/payments` |
| Menu & Tables | `GET/POST /api/menu`, `PUT/DELETE /api/menu/:id`, `PATCH /api/menu/:id/availability`, `GET/POST /api/tables`, `PATCH /api/tables/:id/status` |
| Reservations | `GET/POST /api/reservations`, `PATCH /api/reservations/:id`, `POST /api/reservations/:id/seat` |
| Inventory & Reports | `GET/POST /api/ingredients`, `PATCH /api/ingredients/:id/stock`, `GET /api/reports/sales`, `GET /api/reports/top-items`, `GET /api/reports/kitchen-times` |
| Socket.io | `ticket:new`, `ticket:updated` |

## Verification Summary & Limitations

- **Lint & Production Build:** `npm run lint` (`0` errors) and `npm run build` (`13` static/app routes compiled on Next.js 16.5.3).
- **Unit & Component Tests (Vitest + RTL):** `5` test files (`17/17` tests passing), covering `OrderList`, `KitchenBoard`, `SplitPaymentForm`, `useSocket`, `LoginPage`, `MenuPage`, `ReservationsPage`, and `InventoryPage`.
- **End-to-End Tests (Playwright Chromium):** `4` specs passing (`orders.spec.ts`, `kitchen.spec.ts`, `billing.spec.ts`, `management.spec.ts`) with mocked `/api/*` network routes.
- **Responsive Overflow Check:** Verified `0` horizontal overflow across `11` routes at `375px`, `768px`, and `1440px` (`33/33` checks) with `0` console errors.
- **Limitations:** No backend repository or live Express/MongoDB server is present in this workspace, so API and Socket.io contracts are verified against local mocks rather than a live backend instance.
