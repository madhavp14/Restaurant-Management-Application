# AGENTS.md — Restaurant Management System (CM-PROJ-016)

> **Team ID:** `TEAM-48765`  
> **Project:** Restaurant Management Application  
> **Objective:** Coordinate table service and kitchen orders across Diners, Waiters, Kitchen Staff, and Managers.

---

## 1. Standardized Tech Stack (Mandatory)

All team members and AI coding assistants **must** adhere to this stack:

| Layer | Technology | Notes |
| --- | --- | --- |
| **Frontend** | **Next.js** (App Router) | Responsive UI, React, TypeScript (or clean JS), Tailwind CSS |
| **Backend** | **Node.js + Express.js** | RESTful API, server-side business logic, validation & RBAC |
| **Database** | **MongoDB** (Mongoose ODM) | Persistent storage, schema validation, status history |
| **Version Control** | **Git + GitHub** | 3-branch workflow (`main`, `frontend`, `backend`) |

---

## 2. Repository Structure

```text
Restaurant Management Application/
├── AGENTS.md                 # Project rules, stack, and agent/dev guidelines
├── .agents/                  # AI rules & on-demand skills (architecture, YAGNI, checklists)
├── GIT_WORKFLOW.md           # Branching, PR, merge, and collaboration rules
├── PROJECT_PLAN.md           # Work division, sprint timeline, deliverables
├── Restaurant Management.pdf # Official product specification (CM-PROJ-016)
├── frontend/                 # Next.js application (Kavya K, Fajar Aziz)
│   ├── src/
│   │   ├── app/              # App Router pages (role-aware routes)
│   │   ├── components/       # Reusable UI components
│   │   ├── lib/              # API client, auth helpers, formatters
│   │   └── types/            # Shared TypeScript interfaces
│   ├── .env.example
│   └── package.json
└── backend/                  # Node.js + Express.js API (Madhav P, Ramnath Bhat, Sandeep Raichur)
    ├── src/
    │   ├── config/           # DB connection, env config
    │   ├── models/           # Mongoose schemas
    │   ├── middleware/       # Auth (JWT), RBAC, validation, error handler
    │   ├── routes/           # Express route definitions
    │   ├── controllers/      # Request/response handlers
    │   ├── services/         # Business logic (split-bill math, stock checks)
    │   ├── seeds/            # Fictional seed data & test accounts
    │   └── tests/            # Automated API & acceptance tests
    ├── .env.example
    └── package.json
```

---

## 3. Core Functional Scope (Priority Order)

Implement **Core Requirements (01–06)** first. Stretch goals are only built after core acceptance tests pass.

1. **01 — Menu and Modifiers:** CRUD, categories, modifier groups, availability toggle, validation.
2. **02 — Table and Reservation Management:** Table layout/status (`available`, `reserved`, `occupied`), reservation booking, seating guests.
3. **03 — Order Ticket Creation:** Link ticket to table/waiter, add items + modifiers, **block unavailable/sold-out items**.
4. **04 — Kitchen Display & Preparation Stages:** Stage tracking (`queued` -> `preparing` -> `ready` -> `served`) with status history and live sync to Waiter.
5. **05 — Bill Splitting & Payment Records:** Split evenly, by item, or custom amounts; **totals must reconcile** to the exact cent/paisa; sandbox payment records.
6. **06 — Ingredient Availability & Sales Reports:** Ingredient stock tracking, availability impact, daily/category sales summary.

### Stretch Scope (Only After Core Passes)
- Allergen labels on menu items
- Sold-out item alerts
- Kitchen preparation analytics (average prep time)

---

## 4. Non-Negotiable Engineering Guardrails

- **Security (OWASP ASVS):**
  - Enforce **server-side authentication & role-based authorization** (`diner`, `waiter`, `kitchen`, `manager`) on every protected route. Never rely solely on frontend UI hiding.
  - Validate and sanitize all request bodies, query params, and IDs on the backend.
  - Never commit `.env` files, API keys, DB URIs, or JWT secrets. Always update `.env.example`.
- **Accessibility (WCAG 2.2):**
  - Use semantic HTML, proper `<label>` associations, keyboard navigation, and sufficient color contrast across all Next.js screens.
- **Data Integrity:**
  - Keep fictional seed/test records clearly separated from production data.
  - Store status history timestamps on Tickets and Reservations where applicable.
- **Architecture Changes:**
  - Discuss major schema, auth, or API contract changes with the team before modifying shared code.

