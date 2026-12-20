---
name: backend-endpoint
description: Step-by-step checklist for adding Express + Mongoose endpoints in backend/ following CM-PROJ-016 architecture.
---

# Backend Endpoint Checklist (`backend/src/`)

Keep controllers thin; put business rules in `services/`.

1. **Model (`models/`):** Confirm schema fields, `timestamps: true`, integer paise for money, enums, and `statusHistory`/`lineHistory`.
2. **Validator (`validators/`):** Add Zod schema rejecting unknown fields (`400` on invalid input).
3. **Route (`routes/`):** Chain `auth` -> `authorize(...roles)` -> `validate(schema)` -> `controller`.
4. **Service (`services/`):**
   - Tickets: MongoDB transaction; check `isAvailable` (`409 ITEM_UNAVAILABLE`) + atomic `quantity >= needed` deduction.
   - Reservations: 90-min overlap conflict check (`409`).
   - Kitchen stages: Allow only `new -> preparing -> ready -> served` (`400` otherwise).
   - Bill splits: Integer paise math; reject with `422` if `sum(splits) !== total`.
5. **Real-Time (`sockets/`):** Emit `ticket:new` (to kitchen) or `ticket:updated` (to `waiter:{id}`, `table:{id}`).
6. **Response & Errors:** Return `{ success: true, data, error: null }`; let errors flow to `errorHandler`.
7. **Test (`tests/`):** Add Jest + Supertest case covering happy path, `403` wrong role, and `400`/`409`/`422` edge case.

