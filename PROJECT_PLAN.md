# PROJECT_PLAN.md — Complete Execution Plan (CM-PROJ-016)

> **Project:** Restaurant Management Application  
> **Team ID:** `TEAM-48765`  
> **Stack:** Next.js (App Router) · Node.js + Express.js · MongoDB (Mongoose)  
> **Target Completion:** **Wednesday, Dec 23, 2026** *(tentative — built with a buffer so scope can be adjusted if needed)*

---

## 1. Product Goal & Primary User Journey

Coordinate table service and kitchen orders across **Diners**, **Waiters**, **Kitchen Staff**, and **Managers**.

**Primary User Journey (End-to-End):**
```text
[1. Seat Guest]  -->  [2. Take Order]  -->  [3. Prepare]  -->  [4. Serve]  -->  [5. Settle]
  (Table/Res)         (Order Ticket)       (Kitchen KDS)     (Waiter Sync)    (Split & Pay)
```

---

## 2. Detailed Team Work Division (Zero-Overlap File Ownership)

### A. Madhav P — Backend Lead + Database Architecture
**Track Branch:** `backend` (PR to `main` when ready)  
**Owned Files:** `backend/src/config/`, `backend/src/models/`, `backend/src/middleware/`, `backend/src/seeds/`, `backend/src/app.js`, `backend/.env.example`

**Exact Deliverables:**
1. **Project & DB Setup:** Express app setup with CORS, Helmet, Morgan/logging, MongoDB Atlas/local Mongoose connection (`config/db.js`).
2. **All 7 Mongoose Schemas (`models/`):**
   - `User.js`, `MenuItem.js`, `Table.js`, `Reservation.js`, `Ticket.js`, `Bill.js`, `Ingredient.js` (full field spec in Section 3).
3. **Auth & RBAC (`middleware/auth.js`, `routes/auth.js`):**
   - `POST /api/auth/login` (returns JWT + user role), `GET /api/auth/me`.
   - `requireAuth` + `requireRole(...roles)` middleware enforcing `diner`, `waiter`, `kitchen`, `manager` on every protected route.
4. **Shared Middleware (`middleware/errorHandler.js`, `middleware/validate.js`):**
   - Centralized error handler returning `{ success: false, error: { code, message, details } }`.
5. **Seed Data (`seeds/seed.js`):**
   - Fictional restaurant data: 4 test accounts (one per role), 12+ menu items across 4 categories (including 2 marked `isAvailable: false` for testing), 8 tables, 3 sample reservations, 10 ingredients, and sample historical tickets/bills.
6. **Docs & Deployment:** `API_DOCS.md`, `README.md` setup steps, and hosting Backend + MongoDB.

---

### B. Ramnath Bhat — Backend Engineer (Menu, Tables, Reservations & Order Tickets)
**Track Branch:** `backend` (PR to `main` when ready)  
**Owned Files:** `backend/src/routes/menu.js`, `tables.js`, `reservations.js`, `tickets.js` + matching `controllers/` & `services/`

**Exact Deliverables:**
1. **01 — Menu & Modifiers (`/api/menu`):**
   - `GET /api/menu` (filter by `category`, `available`, search `q`).
   - `POST /api/menu` & `PATCH /api/menu/:id` (Manager only) — CRUD + modifier groups (e.g., Spice Level, Add-ons with `priceDelta`) + `allergens` (stretch).
   - `PATCH /api/menu/:id/availability` (Manager/Kitchen) — toggle `isAvailable`.
   - `DELETE /api/menu/:id` (Manager only).
2. **02 — Table & Reservation Management (`/api/tables`, `/api/reservations`):**
   - `GET /api/tables` (returns all tables with current status & active ticket summary).
   - `POST /api/tables` (Manager) & `PATCH /api/tables/:id/status` (Waiter/Manager: `available`, `reserved`, `occupied`, `cleaning`).
   - `GET /api/reservations`, `POST /api/reservations` (validate party size <= table capacity, no double-booking overlap), `PATCH /api/reservations/:id/seat` (marks reservation `seated`, sets table `occupied`, records `statusHistory`).
3. **03 — Order Ticket Creation (`/api/tickets`):**
   - `POST /api/tickets` & `PATCH /api/tickets/:id/lines` (Waiter/Manager).
   - **Critical Guard:** For every line item, query `MenuItem`. If `!menuItem.isAvailable`, **reject the entire request with `400 Bad Request` (`ITEM_UNAVAILABLE`)** and list the unavailable item(s).
   - Snapshot item name & unit price + modifier `priceDelta` onto the ticket line so later menu price edits don't corrupt open bills.
   - Append to `statusHistory` on creation (`open`).

---

### C. Sandeep Raichur — Backend Engineer (Kitchen Display, Bill Splitting, Inventory & Tests)
**Track Branch:** `backend` (PR to `main` when ready)  
**Owned Files:** `backend/src/routes/kitchen.js`, `bills.js`, `ingredients.js`, `reports.js` + matching `controllers/`, `services/`, and `backend/src/tests/`

**Exact Deliverables:**
1. **04 — Kitchen Display & Stage Sync (`/api/kitchen`):**
   - `GET /api/kitchen/queue` (Kitchen/Waiter/Manager) — returns active tickets/lines grouped or sorted by `queued`, `preparing`, `ready`, `served` with timestamps.
   - `PATCH /api/kitchen/tickets/:id/stage` (Kitchen/Manager) — validates allowed transitions (`queued -> preparing -> ready -> served`), updates ticket/line status, appends `{ status, changedBy, changedAt }` to `statusHistory`.
   - `GET /api/kitchen/stream` (Server-Sent Events / SSE) *or* fast-poll endpoint with `updatedSince` timestamp so Waiter UI updates automatically when Kitchen marks an order `ready`.
2. **05 — Bill Splitting & Sandbox Payments (`/api/bills`):**
   - `POST /api/bills` (Waiter/Manager) — generates bill from a `Ticket` (computes `subtotal`, `tax`, `totalAmount` in integer paise/cents).
   - `POST /api/bills/:id/split` — supports:
     - `equal`: divides `totalAmount` by `count`, assigns any remainder cent/paisa to the first split so **`sum(splits) === totalAmount`**.
     - `by_item`: assigns specific ticket lines (+ proportional tax) to each split.
     - `custom`: accepts custom split amounts and **rejects with `400 Bad Request` (`SPLIT_MISMATCH`)** if `sum(splits) !== totalAmount`.
   - `POST /api/bills/:id/pay` — records sandbox payment (`cash | card_sandbox | upi_sandbox`) for a split or full bill, marks `partial` or `paid`, and marks the linked `Ticket` as `settled` and `Table` as `available`/`cleaning` once fully paid.
3. **06 — Ingredients & Sales Reports (`/api/ingredients`, `/api/reports`):**
   - `GET /api/ingredients`, `POST /api/ingredients`, `PATCH /api/ingredients/:id` (Manager) — track `quantityInStock`, `reorderThreshold`, `isAvailable`.
   - `GET /api/reports/sales` (Manager) — daily revenue, order count, payment breakdown, and top-selling categories.
4. **Automated Acceptance Tests (`backend/src/tests/`):**
   - Jest + Supertest covering: (1) unavailable item blocked, (2) split bill totals reconcile, (3) kitchen status reaches waiter, (4) RBAC `401`/`403` & invalid input `400`.

---

### D. Kavya K — Frontend Engineer (App Shell, Auth, Menu, Tables/Reservations & Reports)
**Track Branch:** `frontend` (PR to `main` when ready)  
**Owned Files:** `frontend/src/app/layout.tsx`, `login/`, `menu/`, `tables/`, `reservations/`, `ingredients/`, `reports/`, `frontend/src/components/ui/`, `frontend/src/lib/`

**Exact Deliverables:**
1. **App Shell & Reusable UI Kit:**
   - Responsive Next.js App Router layout with role-aware sidebar/navbar (`Diner`, `Waiter`, `Kitchen`, `Manager`).
   - `lib/api.ts` (centralized fetch wrapper using `NEXT_PUBLIC_API_URL`, attaches JWT, handles network failure with retryable error state).
   - Shared UI components: `Button`, `Modal`, `StatusBadge`, `EmptyState`, `ErrorBanner`, `LoadingSkeleton`.
   - `/login` page with email/password form + **one-click Demo Account buttons** for Diner, Waiter, Kitchen, Manager.
2. **01 — Menu & Modifiers UI (`/menu`):**
   - Search bar, category tabs, availability badges, modifier preview.
   - Manager controls: Add/Edit menu item modal, modifier group builder, one-click Available/Sold-Out toggle.
3. **02 — Tables & Reservations UI (`/tables`, `/reservations`):**
   - Visual table grid color-coded by status (`available`, `reserved`, `occupied`, `cleaning`).
   - Reservation list + Create Reservation form + **"Seat Guest"** button (transitions table to `occupied` and links to `/orders/new?tableId=...`).
4. **06 — Ingredients & Sales Reports UI (`/ingredients`, `/reports`):**
   - Ingredient stock table with low-stock highlight & quick stock update.
   - Manager Sales Dashboard: Total revenue, orders today, category breakdown.

---

### E. Fajar Aziz — Frontend Engineer (Order Tickets, Kitchen Display & Bill Splitting)
**Track Branch:** `frontend` (PR to `main` when ready)  
**Owned Files:** `frontend/src/app/orders/`, `frontend/src/app/kitchen/`, `frontend/src/app/bills/`, `frontend/src/components/orders/`, `kitchen/`, `bills/`

**Exact Deliverables:**
1. **03 — Order Ticket Creation UI (`/orders`, `/orders/new`):**
   - Select occupied table -> browse menu -> pick modifiers & quantity -> submit ticket.
   - **Unavailable Item Guard:** Sold-out items are clearly badged and disabled in the UI; if an item becomes sold-out mid-order, display the backend `400` error banner cleanly without losing the rest of the cart.
   - Active Orders list for Waiters showing live kitchen status (`queued`, `preparing`, `ready`, `served`).
2. **04 — Kitchen Display System UI (`/kitchen`):**
   - 4-column board (`Queued`, `Preparing`, `Ready`, `Served`) with elapsed time badges, modifier callouts, and kitchen notes.
   - One-click stage progression buttons (`Start Preparing`, `Mark Ready`, `Mark Served`).
   - Auto-sync (polling every 5s or SSE) so Waiter's `/orders` screen reflects `Ready` immediately.
3. **05 — Bill Splitting & Payment UI (`/bills/[ticketId]`):**
   - Itemized bill summary (Subtotal, Tax, Total).
   - Mode tabs: **Full**, **Split Evenly**, **Split by Item**, **Custom Amounts**.
   - Live reconciliation indicator (shows remaining balance; disables Pay/Confirm if custom amounts don't equal total).
   - Sandbox Payment modal (`Cash`, `Card Sandbox`, `UPI Sandbox`) + printable/viewable receipt state.
4. **Final Demo Prep:**
   - Walk through the entire primary journey (`Seat -> Order -> Prepare -> Serve -> Settle`), capture screenshots, and verify mobile + desktop responsiveness.

---

## 3. Complete Database Schema (MongoDB / Mongoose)

| Collection | Key Fields & Constraints |
| --- | --- |
| **User** | `name` (String, req), `email` (String, unique, req), `passwordHash` (String, req), `role` (`diner \| waiter \| kitchen \| manager`) |
| **MenuItem** | `name` (String, req), `category` (String, req), `price` (Number >= 0, integer minor units), `isAvailable` (Boolean, default `true`), `modifiers` (`[{ name, required, options: [{ label, priceDelta }] }]`), `allergens` (`[String]`) |
| **Table** | `tableNumber` (String, unique, req), `capacity` (Number >= 1), `status` (`available \| reserved \| occupied \| cleaning`), `currentTicketId` (ObjectId ref `Ticket`, nullable) |
| **Reservation** | `guestName`, `guestPhone`, `partySize`, `reservedFor` (Date), `tableId` (ObjectId ref `Table`), `status` (`pending \| confirmed \| seated \| cancelled`), `statusHistory` (`[{ status, changedBy, changedAt }]`) |
| **Ticket** | `ticketNumber` (String, unique), `tableId` (ObjectId ref `Table`), `waiterId` (ObjectId ref `User`), `lines` (`[{ menuItemId, nameSnapshot, unitPrice, quantity, selectedModifiers, lineTotal, notes }]`), `status` (`queued \| preparing \| ready \| served \| settled`), `statusHistory` (`[{ status, changedBy, changedAt, note }]`) |
| **Bill** | `ticketId` (ObjectId ref `Ticket`, unique), `subtotal`, `tax`, `totalAmount`, `splitType` (`none \| equal \| by_item \| custom`), `splits` (`[{ label, amount, status: unpaid\|paid, paymentMethod, paidAt }]`), `status` (`unpaid \| partial \| paid`) |
| **Ingredient** | `name` (String, unique), `unit` (`kg \| g \| l \| ml \| pcs`), `quantityInStock` (Number >= 0), `reorderThreshold` (Number >= 0), `isAvailable` (Boolean) |

---

## 4. How We Avoid Blockers & Merge Conflicts

1. **API Contract First (Today):** Frontend (`Kavya` & `Fajar`) and Backend (`Ramnath` & `Sandeep`) build against the exact `/api` JSON shapes in `SKILLS.md` and Section 3 above. Frontend can use temporary mock data on Day 0–1 while Backend finishes endpoints, then flip `NEXT_PUBLIC_API_URL` to the live Express server.
2. **Strict Folder Ownership:** No two people edit the same route/controller/page file.
3. **Daily Small PRs:** Merge working slices to `backend` and `frontend` every evening instead of waiting until Wednesday.

---

## 5. Step-by-Step Timeline (Sun Dec 20 -> Wed Dec 23, 2026)

| Day | Backend Team (`Madhav`, `Ramnath`, `Sandeep`) | Frontend Team (`Kavya`, `Fajar`) | Sync Checkpoint |
| --- | --- | --- | --- |
| **Day 0: Sun (Today)** | • Madhav pushes `.md` docs, sets up `backend/`, all 7 models, Auth/RBAC, & `seed.js`<br>• Ramnath & Sandeep pull `backend` & start their assigned routes | • Kavya scaffolds `frontend/` (Next.js + Tailwind + `lib/api.ts` + UI kit + `/login`)<br>• Fajar pulls `frontend` & sets up `/orders`, `/kitchen`, `/bills` routes | **9:00 PM Sync:** Repo branches live, DB seeded, Auth login working |
| **Day 1: Mon** | • Ramnath completes Menu, Tables, Reservations, Tickets APIs & pushes to `backend`<br>• Sandeep completes KDS, Split Bill, Ingredients & Reports APIs & pushes to `backend` | • Kavya builds Menu UI + Tables & Reservations UI<br>• Fajar builds Order Ticket UI + Kitchen Display UI | **9:00 PM Sync:** All core CRUD + Order -> Kitchen APIs working on `backend` |
| **Day 2: Tue** | • Madhav reviews `backend`, writes `API_DOCS.md`<br>• Sandeep & Ramnath run automated acceptance tests (`400`, `401/403`, split math, KDS sync) | • Fajar finishes Bill Splitting & Payment UI<br>• Kavya finishes Ingredients & Reports UI + WCAG 2.2 accessibility pass<br>• Connect FE to live BE | **9:00 PM Sync:** Full primary journey (`Seat -> Order -> Prepare -> Serve -> Settle`) works end-to-end |
| **Day 3: Wed (Target)** | • Merge `backend` -> `main`<br>• Deploy Backend + MongoDB Atlas<br>• Run final `seed.js` on prod DB | • Merge `frontend` -> `main`<br>• Deploy Frontend (Vercel)<br>• Capture screenshots & walkthrough | **Final Handover:** Live URL, test accounts, test results & docs ready |

*(Buffer Note: If any module slips on Tuesday, stretch items — allergens, sold-out alerts, prep analytics — are dropped first so all 6 core requirements still ship cleanly.)*

---

## 6. Acceptance Tests & Release Deliverables

**Must Pass Before Final Submission:**
- [ ] **Prevent unavailable item ordering:** Blocked in UI + `400 Bad Request` from API.
- [ ] **Split bill totals reconcile:** Equal, by-item, and custom splits always sum to exact `totalAmount`.
- [ ] **Kitchen status updates reach waiter:** `queued -> preparing -> ready -> served` updates reflect on Waiter view.
- [ ] **Security & resilience:** `401`/`403` enforced server-side, invalid inputs rejected with clear messages, network errors show recoverable UI.

**Release Deliverables:**
- [ ] Deployed live URL (Frontend + Backend)
- [ ] Seeded fictional data + 4 role test accounts
- [ ] GitHub repo with `README.md` + `.env.example`
- [ ] Database schema & `API_DOCS.md`
- [ ] Automated test results + screenshots + walkthrough
