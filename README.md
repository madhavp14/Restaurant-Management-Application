<div align="center">

# 🍽️ Passline POS — Restaurant Management System

**Coordinate table service, kitchen orders, split billing, inventory, and live sales reports in real time.**

![Project](https://img.shields.io/badge/Project-CM--PROJ--016-blue?style=flat-square)
![Team](https://img.shields.io/badge/Team-TEAM--48765-6366f1?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-Next.js_16-black?style=flat-square&logo=next.js)
![Backend](https://img.shields.io/badge/Backend-Express.js-339933?style=flat-square&logo=node.js)
![Database](https://img.shields.io/badge/Database-MongoDB_Atlas-47A248?style=flat-square&logo=mongodb)
![Realtime](https://img.shields.io/badge/Realtime-Socket.io-010101?style=flat-square&logo=socket.io)
![Status](https://img.shields.io/badge/Status-Live_%26_Verified-16a34a?style=flat-square)

### 🔗 [Live App (Vercel)](https://restaurant-management-application-mu.vercel.app/) · [API Health (Render)](https://restaurant-management-application-j4ee.onrender.com/api/health) · [GitHub Repo](https://github.com/madhavp14/Restaurant-Management-Application)

</div>

> **Note:** The backend runs on Render's free tier and sleeps when idle. Open the [API Health](https://restaurant-management-application-j4ee.onrender.com/api/health) link once if the first request takes ~30–50 seconds to wake up.

---

## ✨ Overview

A responsive, role-aware full-stack web application (desktop, tablet & mobile) for **Diners**, **Waiters**, **Kitchen Staff**, and **Managers**.

### Primary User Journey
```mermaid
flowchart LR
    A["1. Seat Guest\n(Table / Reservation)"] --> B["2. Take Order\n(Ticket + Modifiers)"]
    B --> C["3. Prepare\n(Kitchen Display)"]
    C --> D["4. Serve\n(Live Socket.io Toast)"]
    D --> E["5. Settle\n(Split Bill + Pay)"]
```

### High-Level Architecture
```mermaid
flowchart TD
    UI["Next.js 16 App Router (frontend/)\nVercel"] <-->|"REST JSON + Socket.io\n(Bearer + httpOnly cookie · 5s polling fallback)"| API["Express.js API + Socket.io (backend/)\nRender"]
    API -->|"Mongoose ODM\n(Transactions)"| DB["MongoDB Atlas\n(Replica Set)"]
```

---

## 🧩 Core Features (`01`–`06`) & Stretch Scope

| # | Module | Highlights |
| --- | --- | --- |
| **01** | **Menu & Modifiers** | Search, category filter, modifier groups, recipe ingredients, allergen labels, availability toggle (`kitchen`, `manager`) |
| **02** | **Tables & Reservations** | Live table statuses (`free`, `reserved`, `occupied`, `needs_cleaning`), 90-min overlap conflict guard (`409`), occupied-table seat guard |
| **03** | **Order Tickets** | Price/name snapshots, MongoDB transaction blocking sold-out items (`409 ITEM_UNAVAILABLE`), atomic ingredient stock deduction |
| **04** | **Kitchen Display (KDS)** | Strict forward-only stages (`new → preparing → ready → served`), live Socket.io room updates (`kitchen`, `waiter:{id}`, `table:{id}`) |
| **05** | **Billing & Payments** | Integer **paise** math (`₹250.50 = 25050`), equal & by-item split reconciliation (`422`), sandbox `Cash / Card / UPI` payments |
| **06** | **Inventory & Reports** | Low-stock alerts, automatic stock deduction, daily sales breakdown, top-selling items, kitchen prep times *(stretch)* |

---

## 🔐 Demo Accounts & Role Permissions

> Password for all fictional demo accounts: **`Password@123`**

| Role | Email | Visible Screens | Key Permissions |
| --- | --- | --- | --- |
| **Manager** | `manager@demo.test` | All 10 screens | Full access: menu CRUD, tables, reservations, orders, KDS, billing, inventory, staff users, reports |
| **Waiter** | `waiter@demo.test` | Dashboard, Orders, Kitchen Display, Billing, Menu, Tables, Reservations | Update table status, manage/seat reservations, create orders, mark `Ready` → `Served`, split bills & record payments |
| **Kitchen** | `kitchen@demo.test` | Dashboard, Orders, Kitchen Display, Menu, Tables, Inventory | Advance `New → Preparing → Ready` *(blocked from `Served`)*, toggle menu availability, adjust ingredient stock |
| **Diner** | `diner@demo.test` | Dashboard, Menu, Tables | View-only: browse/search/filter menu (allergens & sold-out badges) and view live table availability |

---

## 📁 Project Structure

```text
Restaurant Management Application/
├── README.md                 # Project overview, live links, setup & docs
├── AGENTS.md                 # Stack & engineering guardrails (OWASP ASVS, WCAG 2.2)
├── GIT_WORKFLOW.md           # Simple 3-branch Git workflow (main, frontend, backend)
├── PROJECT_PLAN.md           # 5-member architecture & work split
├── .agents/                  # AI coding rules & on-demand checklists
├── docs/
│   ├── api.md                # REST API endpoint reference
│   ├── schema.md             # MongoDB collection schemas
│   └── test-cases.md         # Manual test cases for Kitchen & Diner roles
├── frontend/                 # Next.js 16 + Tailwind v4 (Vercel)
│   ├── .env.example
│   ├── package.json
│   ├── e2e/                  # Playwright E2E specs
│   ├── docs/screenshots/     # Desktop, tablet & mobile UI screenshots
│   └── src/
│       ├── app/              # App Router pages (13 routes)
│       ├── components/       # UI kit, layout (StaffShell), orders, kitchen, billing
│       ├── context/          # AuthContext (cookie + Bearer fallback)
│       ├── hooks/            # useAuth, useFetch, useSocket (5s polling fallback)
│       ├── lib/              # API client, money helpers (paise), service wrappers
│       └── types/            # Shared TypeScript types
└── backend/                  # Express + Socket.io + Mongoose (Render)
    ├── .env.example
    ├── render.yaml           # Render deployment blueprint
    ├── package.json
    └── src/
        ├── app.js            # Express app, Helmet, CORS, sanitize, routes
        ├── server.js         # HTTP server + Socket.io rooms
        ├── config/           # env.js, db.js
        ├── models/           # 8 Mongoose schemas
        ├── middleware/       # auth (JWT/RBAC), validate (Zod), errorHandler
        ├── validators/       # Zod request schemas
        ├── controllers/      # Thin HTTP handlers
        ├── services/         # Business logic (transactions, split math, stock)
        ├── routes/           # Express routes
        ├── sockets/          # Socket.io event emitters
        ├── utils/            # AppError, asyncHandler, response helper
        ├── seed/             # seed.js (fictional demo data)
        └── tests/            # Jest + Supertest integration tests
```

---

## 🚀 Local Setup

### 1. Clone the Repository
```bash
git clone https://github.com/madhavp14/Restaurant-Management-Application.git
cd "Restaurant Management Application"
```

### 2. Backend (`backend/`)
```bash
cd backend
npm install
cp .env.example .env      # Fill MONGO_URI (Atlas), JWT_SECRET, CLIENT_URL
npm run seed              # Seeds 4 demo users, 25 menu items, 10 tables, 10 ingredients
npm run dev               # http://localhost:5000
npm test                  # Jest + Supertest suite
```

### 3. Frontend (`frontend/`)
```bash
cd frontend
npm install
cp .env.example .env.local  # NEXT_PUBLIC_API_URL & NEXT_PUBLIC_SOCKET_URL = http://localhost:5000
npm run dev                 # http://localhost:3000
npm test                    # Vitest unit/contract tests
npm run build               # Next.js production build
```

---

## ✅ Testing & Acceptance Verification

| Check | Result |
| --- | --- |
| **Unavailable Item Block (`01` / `03`)** | **Verified live** — `Truffle Mushroom Pizza` disabled in UI + `409 ITEM_UNAVAILABLE` on API |
| **Split Bill Reconciliation (`05`)** | **Verified live** — `₹740.00 ÷ 3 = ₹246.67 + ₹246.67 + ₹246.66 = ₹740.00` (`422` on mismatch) |
| **Kitchen → Waiter Sync (`04`)** | **Verified live** — Socket.io toast (`Table 5: Butter Naan is SERVED`) + 5s polling fallback |
| **RBAC, Validation & Recovery** | **Verified live** — `401`/`403` enforced server-side, `409` overlap/occupied guards, Zod `400` |
| **Sandbox Payments & Reports (`06`)** | **Verified live** — `UPI` / `Card` / `Cash` recorded (`100% settled · Paid`), reports updated to `₹1,532.75` |
| **Frontend Automated Tests** | **Vitest 25/25 passing** · `tsc --noEmit` **0 errors** · `next build` **13/13 routes** |
| **Backend Automated Tests** | **Jest + Supertest 75/79 locally** *(4 transaction tests require MongoDB Atlas replica set)* |

---

## 👥 Team (`TEAM-48765`)

| Member | Role |
| --- | --- |
| **Madhav P** | Team Lead, Backend Lead, Database (8 Mongoose models), Auth/RBAC, Seed, Docs & Deployment (Atlas + Render + Vercel) |
| **Fajar Aziz** (`J-yriz`) | Frontend Engineer — Full Next.js 16 app, UI kit, KDS, Orders, Split Billing, Socket.io client, Tests & Screenshots |
| **Ramnath Bhat** (`Ramanath1718`) | Backend Engineer — Menu, Tables, Reservations (90-min guard), Order Tickets (transactions) & Tests |
| **Sandeep Raichur** (`SandeepRaichur`) | Backend Engineer — Kitchen Display, Socket.io emitters, Bills/Splits (paise math), Payments, Inventory, Reports & Tests |
| **Kavya K** | Frontend Engineer *(temporarily unavailable due to laptop service & personal issues; modules covered by Fajar Aziz)* |

---

## 📚 Documentation

- [PROJECT_PLAN.md](PROJECT_PLAN.md) — Architecture & 5-member work split
- [GIT_WORKFLOW.md](GIT_WORKFLOW.md) — 3-branch Git collaboration guide
- [AGENTS.md](AGENTS.md) — Tech stack & engineering guardrails
- [docs/schema.md](docs/schema.md) — MongoDB collections & fields
- [docs/api.md](docs/api.md) — REST API endpoint reference
- [docs/test-cases.md](docs/test-cases.md) — Manual test cases (Kitchen & Diner)
- [frontend/docs/implementation-notes.md](frontend/docs/implementation-notes.md) — Frontend verification notes
