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

## Local Setup & Environment Variables

1. **Backend (`backend/`):**
   - Copy `backend/.env.example` to `backend/.env` and configure `NODE_ENV`, `PORT` (`5000`), `MONGO_URI` (MongoDB replica set required for ticket creation transactions), `JWT_SECRET`, `JWT_EXPIRES_IN`, and `CLIENT_URL` (`http://localhost:3000`).
   - Run `npm install && npm run seed && npm start`.
2. **Frontend (`frontend/`):**
   - Copy `frontend/.env.example` to `frontend/.env.local` and configure `NEXT_PUBLIC_API_URL` (`http://localhost:5000`) and `NEXT_PUBLIC_SOCKET_URL` (`http://localhost:5000`).
   - Run `npm install && npm run build && npm run start` (or `npm run dev` for development).

## Verification Summary (Day 4 Stabilization)

- **Lint, Typecheck & Production Build:** `npm run lint` (`0` issues), `npx tsc --noEmit` (`0` errors), and `npm run build` (`13` routes compiled on Next.js 16.5.3).
- **Unit & Component Tests (Vitest + RTL):** `6` test files (`25/25` tests passing), covering `OrderList`, `KitchenBoard`, `SplitPaymentForm`, `useSocket`, API contract normalizers, `LoginPage`, `MenuPage`, `ReservationsPage`, and `InventoryPage`.
- **End-to-End Tests (Playwright Chromium):** `4/4` specs (`orders.spec.ts`, `kitchen.spec.ts`, `billing.spec.ts`, `management.spec.ts`) passing via `npm run test:e2e` (using a local Playwright config targeting `./e2e` and `AuthContext` `/api/auth/me` mocks).
- **Backend Automated Tests (`backend/`):** `npm test` (`6/6` suites, `79/79` tests passing against local MongoDB replica set).
- **Live Full-Stack MCP Playwright Regression (`localhost:3000` + `localhost:5000`):**
  - Verified Waiter login -> Table 3 order creation (`POST /api/tickets` `201`, sold-out item disabled, `409 INSUFFICIENT_STOCK` verified) -> separate Kitchen session real-time `ticket:new` -> `Start Preparing` / `Mark Ready` -> live Waiter `ticket:updated` + notification toast -> `5s` polling fallback when Socket.io is offline -> `Mark Served` -> Bill generation (`₹625.00` / `62500` paise) -> Equal Split (`3` guests: `20834 + 20833 + 20833 = 62500` paise) -> Split by Item (`56000 + 6500 = 62500` paise) -> overpayment guard -> UPI partial payment (`₹560.00`) -> Card final payment (`₹65.00`) -> Bill `paid` & Table 3 auto-settled to `free` -> Manager Sales Report (`₹625.00`).
  - Verified zero horizontal overflow at `375px`, `768px`, and `1440px` across all 9 authenticated routes.
  - Resolved regression where MongoDB ObjectIds ending in 4 digits (e.g., `...4140`) skipped `/api/tables` number resolution across `/orders`, `/kitchen`, `/billing`, `/reservations`, and `NotificationProvider`.
- **Deployment Status & Production Smoke Test:**
  - Frontend (Vercel): `https://restaurant-management-application-mu.vercel.app/`
  - Backend (Render): `https://restaurant-management-application-j4ee.onrender.com` (`/api/health` HTTP `200`, `access-control-allow-credentials: true`, `access-control-allow-origin: https://restaurant-management-application-mu.vercel.app`).
  - Database (MongoDB Atlas): Connected; live queries for tickets, kitchen queue, tables (`10`), and menu items return `200`.
  - Auth & Socket.io: `POST /api/auth/login` returns `200` with Bearer token fallback stored in `sessionStorage`, Socket.io shows `Real-time sync`, and `netErrors: []` across `/dashboard`, `/orders`, `/kitchen`, `/billing`, `/tables`, `/menu`, and logout.
  - Note: Production Vercel currently serves `origin/main` (`4737200`); full Day 4 regression (`Table 4140` resolution fix) was verified on local build and awaits merge of the `frontend` PR.
- **Known Limitations / Remaining Issues:**
  - `NotificationProvider` and active page (`/orders` or `/kitchen`) each register `onPoll` during polling fallback, issuing 2 `GET` requests per 5s interval (deduplicated client-side).
  - `backend` `listTickets` returns unpopulated `tableId`, so frontend relies on `/api/tables` lookup to display human-readable table numbers.
  - Production Vercel deployment currently runs `origin/main` (`4737200`) and will reflect the Day 4 `tableNumber` resolution fix once the `frontend` PR is merged.
- **Screenshots (`frontend/docs/screenshots/`):** `14` live screenshots (`login-desktop`, `dashboard-desktop`, `orders-desktop`, `orders-mobile`, `kitchen-tablet`, `billing-desktop`, `billing-equal-split`, `billing-split-by-item`, `billing-sandbox-payment`, `menu-desktop`, `tables-desktop`, `reservations-desktop`, `inventory-desktop`, `reports-desktop`).
