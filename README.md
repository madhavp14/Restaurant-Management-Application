<div align="center">

# 🍽️ Restaurant Management System

**Coordinate table service, kitchen orders, bill splitting, and inventory in real time.**

![Project](https://img.shields.io/badge/Project-CM--PROJ--016-blue?style=flat-square)
![Team](https://img.shields.io/badge/Team-TEAM--48765-6366f1?style=flat-square)
![Frontend](https://img.shields.io/badge/Frontend-Next.js-black?style=flat-square&logo=next.js)
![Backend](https://img.shields.io/badge/Backend-Express.js-339933?style=flat-square&logo=node.js)
![Database](https://img.shields.io/badge/Database-MongoDB_Atlas-47A248?style=flat-square&logo=mongodb)
![Realtime](https://img.shields.io/badge/Realtime-Socket.io-010101?style=flat-square&logo=socket.io)

</div>

---

## ✨ Overview

A full-stack, role-aware web application built for **Diners**, **Waiters**, **Kitchen Staff**, and **Managers**.

### Primary User Journey
```mermaid
flowchart LR
    A["1. Seat Guest\n(Table / Reservation)"] --> B["2. Take Order\n(Ticket + Modifiers)"]
    B --> C["3. Prepare\n(Kitchen Display)"]
    C --> D["4. Serve\n(Live Waiter Alert)"]
    D --> E["5. Settle\n(Split Bill + Pay)"]
```

### High-Level Architecture
```mermaid
flowchart TD
    UI["Next.js App Router (frontend/)\nVercel"] <-->|"REST JSON + Socket.io\n(5s polling on Vercel)"| API["Express.js API (backend/)\nVercel Serverless"]
    API -->|"Mongoose ODM\n(Transactions)"| DB["MongoDB Atlas\n(Replica Set)"]
```

---

## 🧩 Core Features (01–06)

| # | Module | Highlights |
| --- | --- | --- |
| **01** | **Menu & Modifiers** | Search, category filter, modifier groups, recipe ingredients, availability toggle |
| **02** | **Tables & Reservations** | Visual table statuses (`free`, `reserved`, `occupied`, `needs_cleaning`), 90-min overlap guard |
| **03** | **Order Tickets** | Line-item snapshots (price/name), MongoDB transaction blocking unavailable items (`409`) |
| **04** | **Kitchen Display (KDS)** | Strict stage flow (`new → preparing → ready → served`), live Socket.io sync to Waiter |
| **05** | **Billing & Payments** | Integer **paise** math (`₹250.50 = 25050`), equal & by-item split reconciliation (`422`), sandbox payments |
| **06** | **Inventory & Reports** | Stock thresholds, automatic deduction, daily/category sales & top-item reports |

> **Stretch Scope** *(after all 6 core modules & acceptance tests pass)*: Allergen labels · Sold-out item alerts · Kitchen prep analytics

---

## 📁 Project Structure

```text
Restaurant Management Application/
├── README.md                 # You are here
├── AGENTS.md                 # Stack & engineering guardrails
├── GIT_WORKFLOW.md           # Simple 3-branch Git workflow
├── PROJECT_PLAN.md           # Complete 5-member plan & timeline
├── .agents/                  # AI coding rules & on-demand checklists
├── docs/
│   ├── api.md                # REST API endpoint reference
│   └── schema.md             # MongoDB collection schema reference
├── frontend/                 # Next.js App Router (Kavya K, Fajar Aziz)
└── backend/                  # Express + Socket.io + Mongoose (Madhav, Ramnath, Sandeep)
    ├── .env.example
    ├── package.json
    └── src/
        ├── app.js            # Express app, security & routes
        ├── server.js         # HTTP server + Socket.io rooms
        ├── config/           # env.js, db.js
        ├── models/           # 8 Mongoose schemas
        ├── middleware/       # auth (JWT/RBAC), validate (Zod), errorHandler
        ├── validators/       # Zod request schemas
        ├── controllers/      # Thin request/response handlers
        ├── services/         # Business logic
        ├── routes/           # Express route definitions
        ├── utils/            # AppError, asyncHandler, response helper
        ├── seed/             # seed.js (fictional data)
        └── tests/            # Jest + Supertest acceptance tests
```

---

## 🚀 Quick Start (Backend)

### 1. Clone & Switch Branch
```bash
git clone git@github.com-personal:madhavp14/Restaurant-Management-Application.git
cd "Restaurant Management Application"
git checkout backend
```

### 2. Install & Configure Environment
```bash
cd backend
npm install
cp .env.example .env
```

Edit `backend/.env` with your **MongoDB Atlas** URI (replica set required for transactions) and a strong `JWT_SECRET`.

### 3. Seed Fictional Data
```bash
npm run seed
```

### 4. Run Server & Tests
```bash
npm run dev     # Starts API + Socket.io on http://localhost:5000
npm test        # Runs Jest + Supertest suite
```

---

## 🔐 Demo Test Accounts

> Password for all fictional demo accounts: **`Password@123`**

| Role | Email | Access Scope |
| --- | --- | --- |
| **Manager** | `manager@demo.test` | Full access: menu, tables, inventory, reports, staff accounts |
| **Waiter** | `waiter@demo.test` | Tables, reservations, create orders, serve food, bills & payments |
| **Kitchen** | `kitchen@demo.test` | View kitchen queue, advance preparation stages, view inventory |
| **Diner** | `diner@demo.test` | Browse menu, create/view own reservations |

---

## 👥 Team & Git Workflow (3 Branches)

| Member | Branch | Focus Area |
| --- | --- | --- |
| **Madhav P** | `backend` | DB schemas (8 models), Auth/RBAC, middleware, Socket.io setup, seed, docs, deploy |
| **Ramnath Bhat** | `backend` | Menu, Tables, Reservations (conflict guard), Order Tickets (transactions) |
| **Sandeep Raichur** | `backend` | Kitchen Display, Socket events, Bills/Splits (paise math), Payments, Inventory & Reports |
| **Kavya K** | `frontend` | App shell, Auth, UI kit, Dashboard, Menu, Tables, Reservations, Inventory & Reports |
| **Fajar Aziz** | `frontend` | Order Tickets, Kitchen Display (KDS), Waiter live sync, Billing/Payments & screenshots |

> **Golden Rule:** Never push directly to `main`. Always run `git pull --rebase origin <branch>` before pushing. See [GIT_WORKFLOW.md](GIT_WORKFLOW.md).

---

## ✅ Key Acceptance Tests

- [x] **Health, Auth Guard & Validation:** `401` without cookie, `400` on invalid input, `404` standard envelope *(starter tests passing via `npm test`)*
- [ ] **Unavailable Item Guard:** Blocked in UI + `409 ITEM_UNAVAILABLE` on API
- [ ] **Split Bill Reconciliation:** Integer paise math; `sum(splits) === total` (else `422`)
- [ ] **Kitchen → Waiter Sync:** Socket.io `ticket:updated` + 5s polling fallback
- [ ] **Security & Accessibility:** RBAC `403`, Zod validation, OWASP ASVS & WCAG 2.2 checks

---

## 📚 Documentation Links

- [PROJECT_PLAN.md](PROJECT_PLAN.md) — Full 5-member work split & sprint timeline
- [GIT_WORKFLOW.md](GIT_WORKFLOW.md) — Branch rules & daily Git commands
- [AGENTS.md](AGENTS.md) — Tech stack & non-negotiable guardrails
- [docs/schema.md](docs/schema.md) — All 8 MongoDB collections
- [docs/api.md](docs/api.md) — REST API endpoint reference

