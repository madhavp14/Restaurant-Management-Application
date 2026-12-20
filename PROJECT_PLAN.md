# PROJECT_PLAN.md — Restaurant Management System (CM-PROJ-016)

> **Team ID:** `TEAM-48765` | **Team Size:** 5 Members  
> **Stack:** Next.js (App Router, Tailwind) · Node.js + Express.js · MongoDB Atlas (Mongoose) · Socket.io · Zod  
> **Git Branches:** `main` (protected), `frontend` (`frontend/`), `backend` (`backend/`)  
> **Target Completion:** **Wednesday, Dec 23, 2026** *(tentative — subject to change)*

---

## 1. Team Role Assignments (5 Members)

### Backend Track (`backend/` on `backend` branch)

#### 1. Madhav P — Backend Lead, Database, Auth & Deployment
- **Owned Files:** `backend/src/app.js`, `server.js`, `config/`, `models/`, `middleware/`, `routes/auth.js`, `routes/users.js`, `seed/seed.js`, `docs/`
- **Responsibilities:**
  - Scaffold `backend/` (Express, `http` + Socket.io, `config/db.js`, `config/env.js`).
  - Build all **8 Mongoose models** (`timestamps: true`): `User`, `MenuItem`, `Table`, `Reservation`, `Ticket`, `Bill`, `Payment`, `Ingredient`.
  - Auth & RBAC: `POST /api/auth/register`, `POST /api/auth/login`, `POST /api/auth/logout`, `GET /api/auth/me`, `GET/POST /api/users`, `PATCH /api/users/:id`.
  - Security middleware: `bcrypt` (cost >= 10), JWT in `httpOnly` cookie, `auth` & `authorize(...roles)` middleware, Zod `validate` middleware, `errorHandler`, `helmet`, CORS, `express-mongo-sanitize`, login rate limiter.
  - Seed script (`npm run seed`): 4 demo accounts (`manager@demo.test`, `waiter@demo.test`, `kitchen@demo.test`, `diner@demo.test`), 10 tables, ~25 menu items across 5 categories (with allergens & 1 out-of-stock item), ingredients, sample tickets & bills.
  - Docs & Hosting: `docs/api.md`, `docs/schema.md`, MongoDB Atlas + Vercel (`backend/api/index.js`, `vercel.json`) deployment.

#### 2. Ramnath Bhat — Backend (Menu, Tables, Reservations & Order Tickets)
- **Owned Files:** `backend/src/routes/{menu,tables,reservations,tickets}.js`, matching `controllers/`, `services/`, `validators/`, `tests/`
- **Responsibilities:**
  - **Menu (`/api/menu`):** `GET /menu` (search, category, availability filters), `POST /menu`, `PUT /menu/:id`, `PATCH /menu/:id/availability`, `DELETE /menu/:id` (with `modifierGroups`, `recipe`, `allergens`, `prepTimeMins`).
  - **Tables (`/api/tables`):** `GET /tables`, `POST /tables`, `PATCH /tables/:id/status` (`free | reserved | occupied | needs_cleaning`).
  - **Reservations (`/api/reservations`):** `GET /reservations` (date, status filters), `POST /reservations` (**90-min overlap conflict check -> `409`**), `PATCH /reservations/:id`, `POST /reservations/:id/seat`.
  - **Tickets (`/api/tickets`):** `GET /tickets`, `GET /tickets/:id`, `POST /tickets`, `POST /tickets/:id/lines`:
    - Inside a **MongoDB transaction**: check `isAvailable === true` (else **`409 ITEM_UNAVAILABLE`**), atomically deduct ingredient stock (`quantity >= needed`), snapshot `nameSnapshot` & `priceSnapshot` (integer paise), record `statusHistory`, emit `ticket:new` via Socket.io.
  - Jest + Supertest tests for Menu, Tables, Reservations, Tickets (unavailable item block, `400`, `403`, `409`).

#### 3. Sandeep Raichur — Backend (Kitchen Display, Socket.io, Billing, Payments & Reports)
- **Owned Files:** `backend/src/routes/{kitchen,bills,payments,ingredients,reports}.js`, `sockets/`, matching `controllers/`, `services/`, `validators/`, `tests/`
- **Responsibilities:**
  - **Kitchen & Line Status (`/api/kitchen`, `/api/tickets/:id/lines/:lineId/status`):** `GET /kitchen/queue`, enforce strict stage transitions (`new -> preparing -> ready -> served`; invalid transitions return `400`), append `lineHistory`/`statusHistory`, emit `ticket:updated` to `waiter:{waiterId}` & `table:{tableId}` Socket.io rooms.
  - **Bills & Payments (`/api/bills`, `/api/payments`):** `POST /tickets/:id/bill`, `GET /bills/:id`, `POST /bills/:id/split` (integer paise math; equal & by-item splits; reject with **`422`** if `sum(splits) !== total`), `POST /bills/:id/payments` (sandbox `cash | card | upi`, update bill status & free table), `GET /payments`.
  - **Ingredients & Reports (`/api/ingredients`, `/api/reports`):** `GET/POST /ingredients`, `PATCH /ingredients/:id/stock`, `GET /reports/sales?from&to`, `GET /reports/top-items`, `GET /reports/kitchen-times` *(stretch)*.
  - Jest + Supertest tests for transitions, Socket.io events, split-bill paise reconciliation (`₹100 ÷ 3`), payments, reports.

---

### Frontend Track (`frontend/` on `frontend` branch)

#### 4. Kavya K — Frontend (Shell, Auth, Shared UI, Menu, Tables, Reservations, Inventory & Reports)
- **Owned Files:** `frontend/src/app/{login,dashboard,menu,tables,reservations,inventory,reports}/`, `components/`, `context/AuthContext.tsx`, `hooks/{useAuth,useFetch}.ts`, `lib/`
- **Responsibilities:**
  - Scaffold `frontend/` (Next.js App Router, Tailwind CSS, `.env.example` with `NEXT_PUBLIC_API_URL`).
  - `AuthContext`, `useAuth`, `useFetch`, `lib/api.ts` (`credentials: 'include'`, recoverable error + Retry), `lib/formatters.ts` (paise -> ₹).
  - Shared WCAG 2.2 UI components: `Button`, `Modal`, `DataTable`, `StatusBadge` (colour + text/icon), `EmptyState`, `ErrorBanner`.
  - Pages: `/login`, `/dashboard` (role-aware), `/menu` (search, category filter, modifier editor), `/tables` (status grid), `/reservations` (form, date filter, seat guest), `/inventory` (low stock highlight, update stock), `/reports` (date range, daily sales, top items).
  - React Testing Library tests for forms, empty & error states.

#### 5. Fajar Aziz — Frontend (Orders, Kitchen Display, Waiter Real-Time Sync & Billing/Payments)
- **Owned Files:** `frontend/src/app/{orders,kitchen,billing}/`, `hooks/useSocket.ts`, order/kitchen/billing components, `docs/screenshots/`
- **Responsibilities:**
  - `useSocket.ts`: Socket.io client + **5-second polling fallback** + `"Reconnecting…"` banner on disconnect.
  - **New Order & Orders (`/orders`):** Pick table, add items + modifiers, running total in ₹, unavailable items greyed out & disabled, handle `409 ITEM_UNAVAILABLE` cleanly.
  - **Kitchen Display (`/kitchen`):** Tablet-friendly columns (`New` / `Preparing` / `Ready`), large touch buttons, elapsed timer, auto-refresh.
  - **Waiter Notifications:** `aria-live` toast when Kitchen updates status (`"Table 5: Paneer Tikka is READY"`).
  - **Billing & Payments (`/billing`):** Bill detail, equal & by-item split UI, paise-exact total check, sandbox payment recording (`cash | card | upi`).
  - React Testing Library tests + E2E journey walkthrough (`Seat -> Order -> Kitchen -> Serve -> Pay`) + `docs/screenshots/` + Vercel deploy.

---

## 2. Timeline (Target: Wednesday, Dec 23, 2026 — Subject to Change)

- **Day 0 (Sun):** Madhav scaffolds `backend/` + 8 models + Auth/RBAC + `seed.js`; Kavya scaffolds `frontend/` + Auth + shared UI kit; Ramnath, Sandeep, and Fajar pull their track branches and start core modules.
- **Day 1 (Mon):** Ramnath & Sandeep complete core Backend APIs (`menu`, `tables`, `reservations`, `tickets`, `kitchen`, `bills`, `payments`, `ingredients`, `reports`) on `backend`; Kavya builds Menu, Tables, Reservations UIs; Fajar builds Order & Kitchen Display UIs on `frontend`.
- **Day 2 (Tue):** Fajar finishes Billing/Payments UI + Socket.io/polling sync; Kavya finishes Inventory & Reports UIs + WCAG 2.2 pass; full FE–BE integration; all Jest/Supertest + RTL acceptance tests run & passing.
- **Day 3 (Wed):** Merge `backend -> main` and `frontend -> main`, deploy `backend/` and `frontend/` to Vercel with MongoDB Atlas (5s polling handles live kitchen updates on serverless), run `npm run seed`, smoke-test primary journey on live URL, capture screenshots & walkthrough.

---

## 17. Team Work Split (5 Members — `backend` & `frontend` Branches)

### Backend Team (`backend/` on `backend` branch)

| Member | Ownership | Exact Modules & Responsibilities |
| --- | --- | --- |
| **Madhav P** *(Lead, Foundation & DB)* | Setup, Models, Auth, Seed, Deploy | • `backend/` setup (`app.js`, `server.js` with HTTP + Socket.io, `api/index.js`, `vercel.json`, `config/db.js`, `env.js`)<br>• All **8 Mongoose models** (`User`, `MenuItem`, `Table`, `Reservation`, `Ticket`, `Bill`, `Payment`, `Ingredient`)<br>• Auth & Users (`/auth/register`, `/login`, `/logout`, `/me`, `/users`), `bcrypt` + `httpOnly` JWT cookie, `auth` & `authorize` RBAC middleware, Zod `validate`, `errorHandler`, `helmet`, CORS, `express-mongo-sanitize`, login rate limiter<br>• `seed/seed.js` (`npm run seed` with 4 demo users, 10 tables, ~25 menu items, 1 out-of-stock item)<br>• `docs/api.md`, `docs/schema.md`, MongoDB Atlas + Vercel deployment |
| **Ramnath Bhat** *(Service Flow APIs)* | Menu, Tables, Reservations & Tickets | • **Menu (`/api/menu`):** search/category/availability filters, CRUD, `modifierGroups`, `recipe`, `allergens`, availability toggle<br>• **Tables (`/api/tables`):** status updates (`free \| reserved \| occupied \| needs_cleaning`)<br>• **Reservations (`/api/reservations`):** 90-min overlap conflict check (`409`), seat guest flow<br>• **Tickets (`/api/tickets`):** MongoDB transaction checking `isAvailable` (`409 ITEM_UNAVAILABLE`), atomic ingredient stock deduction, `nameSnapshot`/`priceSnapshot` (paise), `statusHistory`, emit `ticket:new` Socket.io event<br>• Jest + Supertest tests for Menu, Tables, Reservations, Tickets (`400`, `403`, `409`) |
| **Sandeep Raichur** *(Kitchen, Billing & Reports APIs)* | Kitchen, Socket.io, Bills, Payments, Inventory & Reports | • **Kitchen (`/api/kitchen`, `/tickets/:id/lines/:lineId/status`):** queue, strict transitions (`new -> preparing -> ready -> served`, `400` on invalid), `lineHistory`, Socket.io `ticket:updated` to `waiter:{waiterId}` & `table:{tableId}`<br>• **Bills & Payments (`/api/bills`, `/api/payments`):** generate bill, `equal` & `by_item` split in integer paise (`422` if `sum(splits) !== total`), sandbox payments (`cash \| card \| upi`), free table when paid<br>• **Inventory & Reports (`/api/ingredients`, `/api/reports`):** stock CRUD, `sales?from&to`, `top-items`, `kitchen-times` *(stretch)*<br>• Jest + Supertest tests for transitions, split paise math (`₹100 ÷ 3`), payments, reports |

### Frontend Team (`frontend/` on `frontend` branch)

| Member | Ownership | Exact Screens & Responsibilities |
| --- | --- | --- |
| **Kavya K** *(Shell, Auth, Menu, Tables, Inventory & Reports)* | Foundation, Auth & Management UI | • `frontend/` Next.js + Tailwind scaffold, `.env.example` (`NEXT_PUBLIC_API_URL`)<br>• `AuthContext`, `useAuth`, `useFetch`, `lib/api.ts` (`credentials: 'include'`, retryable errors), `lib/formatters.ts` (paise -> ₹)<br>• Shared WCAG 2.2 components (`Button`, `Modal`, `DataTable`, `StatusBadge`, `EmptyState`, `ErrorBanner`)<br>• Screens: `/login`, `/dashboard` (role-aware), `/menu` (search, filter, modifier editor), `/tables` (status grid), `/reservations` (form, date filter, seat guest), `/inventory` (low stock, update stock), `/reports` (date range, sales, top items)<br>• React Testing Library tests for forms, empty & error states |
| **Fajar Aziz** *(Orders, Kitchen Display & Billing)* | Live Service & Payment UI | • `hooks/useSocket.ts` (Socket.io client + **5s polling fallback** + `"Reconnecting…"` banner)<br>• **New Order & Orders (`/orders`):** pick table, items + modifiers, running ₹ total, unavailable items greyed out & disabled, handle `409 ITEM_UNAVAILABLE`<br>• **Kitchen Display (`/kitchen`):** tablet-friendly columns (`New` / `Preparing` / `Ready`), big buttons, elapsed timer, auto-refresh<br>• **Waiter Notifications:** `aria-live` toast (`"Table 5: Paneer Tikka is READY"`)<br>• **Billing (`/billing`):** bill detail, equal & by-item split UI, paise-exact totals, sandbox payment (`cash \| card \| upi`)<br>• RTL tests + E2E journey walkthrough + `docs/screenshots/` + Vercel deploy |

---

## 18. Git Workflow (3 Branches)

- **Branches:** `main` (protected), `backend` (Madhav, Ramnath, Sandeep -> `backend/` only), `frontend` (Kavya, Fajar -> `frontend/` only).
- **Daily rule:** `git pull --rebase origin backend` (or `frontend`) before every `git push`. Merge `backend -> main` and `frontend -> main` via PR once tests pass.

