# Frontend Implementation Notes (Passline POS)

## Scope & Module Architecture

The frontend implements both the live service modules (Orders `/orders`, Kitchen Display `/kitchen`, Real-time Socket.io sync & waiter notifications, Billing & Split Checkout `/billing`) and the shared foundation & operations modules (`/login`, `/dashboard`, `/menu`, `/tables`, `/reservations`, `/inventory`, `/reports`, `lib/api.ts`, `lib/formatters.ts`, `AuthContext`, `components/ui/*`).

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
   - Joins backend Socket.io rooms (`join:kitchen` and `join:waiter`) on connect and reconnect, guarded by staff authentication in `NotificationProvider`.
   - Listens for `ticket:new` and `ticket:updated` events normalized via `normalizeTicketSocketPayload`, and resolves table numbers from `/api/tables` when events carry unpopulated `tableId` strings.
   - Falls back to 5,000 ms polling and displays `ConnectionBanner` (`"Reconnecting…"`) when disconnected.

4. **Billing & Integer-Paise Split Checkout (`src/app/billing/page.tsx`):**
   - Integrates `POST /api/bills/tickets/:id/bill` from `/orders` and `/billing` to generate 1-to-1 bills from active/served tickets.
   - Equal splits send `{ mode: 'equal', count }` and by-item splits send `{ mode: 'by_item', splits: [{ label, amount }] }`.
   - Payments send `{ splitIndex, amount, method, reference? }` to `POST /api/bills/:id/payments` and load persisted payment history via `GET /api/payments?billId=...`.

5. **Operations Modules (`/menu`, `/tables`, `/reservations`, `/inventory`, `/reports`):**
   - `/menu`: search, category & availability filtering, one-click sold-out toggle, full create/edit modal mapping modifier `label` and `extraPrice` to backend Zod schemas.
   - `/tables`: status grid (`free`, `reserved`, `occupied`, `needs_cleaning`), inline status updates, and integer table creation modal.
   - `/reservations`: maps backend `booked` status to UI `Confirmed`, enforces `tableId`, `customerName`, `phone`, `dateTime`, `partySize`, handles `409 RESERVATION_CONFLICT`, and supports `Seat Guest` / `Cancel`.
   - `/inventory`: stock table with `Low stock` threshold warnings, inline adjustment modal, and ingredient creation constrained to backend units (`g`, `ml`, `pcs`).
   - `/reports`: date range selector mapped to `totalRevenue`, `paymentCount`, `daily[].revenue`, `daily[].count`, `items[].totalQuantity`, `items[].totalRevenue`, and `avgPrepMins`.

## Backend Integration Endpoints

All API calls target `NEXT_PUBLIC_API_URL` and parse `{ success, data, error }`:

| Area | Integrated Endpoints |
|---|---|
| Auth | `POST /api/auth/login`, `POST /api/auth/register`, `POST /api/auth/logout`, `GET /api/auth/me` |
| Orders & Kitchen | `GET/POST /api/tickets`, `GET /api/tickets/:id`, `POST /api/tickets/:id/lines`, `GET /api/kitchen/queue`, `PATCH /api/kitchen/tickets/:id/lines/:lineId/status` |
| Billing & Payments | `GET /api/bills`, `POST /api/bills/tickets/:id/bill`, `GET /api/bills/:id`, `POST /api/bills/:id/split`, `POST /api/bills/:id/payments`, `GET /api/payments` |
| Menu & Tables | `GET/POST /api/menu`, `PUT/DELETE /api/menu/:id`, `PATCH /api/menu/:id/availability`, `GET/POST /api/tables`, `PATCH /api/tables/:id/status` |
| Reservations | `GET/POST /api/reservations`, `PATCH /api/reservations/:id`, `POST /api/reservations/:id/seat` |
| Inventory & Reports | `GET/POST /api/ingredients`, `PATCH /api/ingredients/:id/stock`, `GET /api/reports/sales`, `GET /api/reports/top-items`, `GET /api/reports/kitchen-times` |
| Socket.io | `join:kitchen`, `join:waiter`, `ticket:new`, `ticket:updated` |

## Verification Summary

- **Lint, Typecheck & Production Build:** `npm run lint` (`0` issues), `npx tsc --noEmit` (`0` errors), and `npm run build` (`13` static/app routes compiled on Next.js 16.5.3).
- **Unit & Component Tests (Vitest + RTL):** `6` test files (`22/22` tests passing), covering `OrderList`, `KitchenBoard`, `SplitPaymentForm`, `useSocket` (including room joins), API contract normalizers, `LoginPage`, `MenuPage`, `ReservationsPage`, and `InventoryPage`.
- **End-to-End Tests (Playwright Chromium):** `4/4` mocked specs (`orders.spec.ts`, `kitchen.spec.ts`, `billing.spec.ts`, `management.spec.ts`) passing, plus live full-stack browser walkthrough against Express + MongoDB replica set + Socket.io (`Waiter Login -> Order -> Real-time Kitchen -> Serve -> Bill -> 3-way Equal Split -> Sandbox Payments -> Table Free -> Manager Reports/Inventory -> Logout` and `375px` mobile zero-overflow checks).
- **Screenshots:** `11` live screenshots stored in `frontend/docs/screenshots/` (`login-desktop`, `dashboard-desktop`, `orders-desktop`, `orders-mobile`, `kitchen-tablet`, `billing-desktop`, `menu-desktop`, `tables-desktop`, `reservations-desktop`, `inventory-desktop`, `reports-desktop`).
