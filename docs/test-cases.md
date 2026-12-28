# Manual Test Cases — Kitchen & Diner Roles (`CM-PROJ-016`)

> **Live URL:** `https://restaurant-management-application-mu.vercel.app/login`  
> **Password for all demo accounts:** `Password@123`  
> **Accounts:** `kitchen@demo.test` (Kitchen) · `diner@demo.test` (Diner)

---

## 1. Kitchen Role (`kitchen@demo.test`)

| ID | Screen / Action | Expected Result | Status |
| --- | --- | --- | --- |
| **K-01** | `/login` — Sign in as `kitchen@demo.test` (test password eye toggle) | Password toggles visible/hidden; redirects to `/dashboard` showing `Demo Kitchen (kitchen)` | [ ] |
| **K-02** | `/dashboard` — Load role-aware overview | Shows kitchen queue stats cleanly; no 500/runtime errors | [ ] |
| **K-03** | `/kitchen` — View Kitchen Display System (KDS) | Displays active tickets across **New / Preparing / Ready** with modifiers & elapsed timer | [ ] |
| **K-04** | `/kitchen` — Click **Start Preparing** on a `New` ticket | Transitions `new → preparing` (`200 OK`) and emits `ticket:updated` | [ ] |
| **K-05** | `/kitchen` — Click **Mark Ready** on a `Preparing` ticket | Transitions `preparing → ready` (`200 OK`) and notifies waiter | [ ] |
| **K-06** | `/kitchen` — Verify **Mark Served** button (RBAC guard) | Kitchen **cannot** mark served (`403 FORBIDDEN`; only `waiter`/`manager` can) | [ ] |
| **K-07** | `/inventory` — View ingredients & adjust stock | Can view list & update stock (`PATCH /api/ingredients/:id/stock`); **cannot** add new ingredient (`403`) | [ ] |
| **K-08** | `/menu` — View menu & toggle availability | Can view menu & toggle `isAvailable` (`PATCH /api/menu/:id/availability`); **cannot** create/delete dish (`403`) | [ ] |
| **K-09** | `/orders` — View tickets | Can read active tickets (`GET /api/tickets`); **cannot** create new order (`403`) | [ ] |
| **K-10** | `/billing`, `/reports`, `/reservations` — RBAC check | Blocked cleanly with `403 FORBIDDEN` (`You do not have permission for this action`) | [ ] |

---

## 2. Diner Role (`diner@demo.test`)

| ID | Screen / Action | Expected Result | Status |
| --- | --- | --- | --- |
| **D-01** | `/login` — Sign in as `diner@demo.test` | Redirects to `/dashboard` showing `Demo Diner (diner)` | [ ] |
| **D-02** | `/menu` — Browse, search & filter menu | Shows 25 items; search & category filters work; `Truffle Mushroom Pizza` marked **Sold out** | [ ] |
| **D-03** | `/menu` — Verify read-only access | Cannot edit, toggle availability, or delete menu items (`403 FORBIDDEN`) | [ ] |
| **D-04** | `/tables` — View table availability | Sees all 10 tables & statuses (`free`, `reserved`, `occupied`, `needs_cleaning`) | [ ] |
| **D-05** | `/tables` — Verify read-only access | Cannot add table or change table status (`403 FORBIDDEN`) | [ ] |
| **D-06** | `/orders` — RBAC check | Blocked with `403 FORBIDDEN` | [ ] |
| **D-07** | `/kitchen` — RBAC check | Blocked with `403 FORBIDDEN` | [ ] |
| **D-08** | `/billing` — RBAC check | Blocked with `403 FORBIDDEN` | [ ] |
| **D-09** | `/reservations` — RBAC check | Blocked with `403 FORBIDDEN` (`waiter`, `manager` only) | [ ] |
| **D-10** | `/inventory` & `/reports` — RBAC check | Blocked with `403 FORBIDDEN` | [ ] |

---

## 3. Known Edge Cases to Verify
- **Cross-origin login cookie:** Works in Chrome/Brave/Incognito via `Bearer` token fallback (`sessionStorage`).
- **Invalid input (`400`):** Empty email/password on `/login` shows inline Zod validation error.
- **Render free-tier wake-up:** Open `/api/health` if the first request hangs after 15 min of inactivity.

