# Architecture Rules — CM-PROJ-016 (TEAM-48765)

1. **Folder Structure (Mandatory):**
   - `frontend/` — Next.js (App Router), React, Tailwind CSS (`frontend` branch).
   - `backend/` — Node.js + Express.js + Socket.io (`backend` branch).
   - **Strict ownership:** Frontend devs edit `frontend/` only; Backend devs edit `backend/` only.
2. **Database (MongoDB Atlas + Mongoose):**
   - Replica set required for transactions (e.g., ticket creation + atomic stock deduction).
   - **8 Models** (`timestamps: true`): `User`, `MenuItem`, `Table`, `Reservation`, `Ticket`, `Bill`, `Payment`, `Ingredient`.
   - Snapshot `nameSnapshot` and `priceSnapshot` on ticket lines; keep `statusHistory` / `lineHistory`.
3. **Money Rule:** Store all amounts as **integer paise** (`₹250.50 = 25050`). Never use floats. Remainder paise go to first splits so `sum(splits) === total`.
4. **Auth, Validation & Errors:**
   - JWT in `httpOnly` cookie + `bcrypt` (cost >= 10). Never return `passwordHash`.
   - Server-side `auth` + `authorize(...roles)` on every protected route (`diner | waiter | kitchen | manager`).
   - Validate all inputs with **Zod**; reject unknown fields.
   - API envelope: `{ success, data, error }`. Key codes: `400` invalid input/transition, `401`/`403` auth/RBAC, `409` conflict/unavailable item, `422` split mismatch.
5. **Real-Time & Hosting:**
   - Socket.io events (`ticket:new`, `ticket:updated`) with **5-second polling fallback** + `"Reconnecting…"` banner.
   - Hosting: Vercel for both `frontend/` and `backend/` (serverless `api/index.js`), MongoDB Atlas. Note: Vercel serverless does not keep WebSockets open, so live updates rely on the 5s polling fallback in production. Never commit `.env`.
6. **Accessibility (WCAG 2.2):** Visible `<label>`, 4.5:1 contrast, status never by color alone, keyboard focus, semantic HTML, `aria-live` toasts/errors.

