# REST API Reference

Base URL: `/api`  
Response envelope: `{ "success": true|false, "data": ..., "error": null|{ "code", "message", "details?" } }`

## Auth & Users
| Method | Endpoint | Roles | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/health` | Public | Health check |
| `POST` | `/api/auth/register` | Public | Register diner; sets `httpOnly` JWT cookie |
| `POST` | `/api/auth/login` | Public | Login (rate-limited); sets `httpOnly` JWT cookie |
| `POST` | `/api/auth/logout` | Public | Clears JWT cookie |
| `GET` | `/api/auth/me` | Authenticated | Returns current user |
| `GET` | `/api/users` | `manager` | List all users |
| `POST` | `/api/users` | `manager` | Create staff/user account |
| `PATCH` | `/api/users/:id` | `manager` | Update user name/role/isActive |

## Menu, Tables, Reservations & Tickets
| Method | Endpoint | Roles | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/menu` | Public | Filters: search, category, availability |
| `POST` / `PUT` / `DELETE` | `/api/menu`, `/api/menu/:id` | `manager` | Menu item & modifier CRUD |
| `PATCH` | `/api/menu/:id/availability` | `kitchen`, `manager` | Toggle `isAvailable` |
| `GET` | `/api/tables` | Public | Filter by status |
| `POST` | `/api/tables` | `manager` | Create table |
| `PATCH` | `/api/tables/:id/status` | `waiter`, `manager` | Update table status |
| `GET` | `/api/reservations` | `diner` (own), `waiter`, `manager` | Filters: date, status |
| `POST` | `/api/reservations` | `diner`, `waiter`, `manager` | 90-min overlap check (`409`) |
| `PATCH` | `/api/reservations/:id` | `waiter`, `manager` | Update reservation |
| `POST` | `/api/reservations/:id/seat` | `waiter`, `manager` | Marks `seated` + sets table `occupied` |
| `GET` | `/api/tickets`, `/api/tickets/:id` | `waiter`, `kitchen`, `manager` | Filters: `status`, `tableId`, `waiterId` |
| `POST` | `/api/tickets`, `/api/tickets/:id/lines` | `waiter`, `manager` | Transaction: `409 ITEM_UNAVAILABLE`, atomic stock deduction, emits `ticket:new` / `ticket:updated` |

## Kitchen, Bills, Payments, Ingredients & Reports
| Method | Endpoint | Roles | Notes |
| --- | --- | --- | --- |
| `GET` | `/api/kitchen/queue` | `kitchen`, `waiter`, `manager` | Active tickets, oldest first |
| `PATCH` | `/api/kitchen/tickets/:id/lines/:lineId/status` | `kitchen`/`manager` (`preparing`, `ready`); `waiter`/`manager` (`served`) | Strict forward-only transitions (`400`), emits `ticket:updated` |
| `POST` | `/api/bills`, `/api/bills/tickets/:id/bill` | `waiter`, `manager` | Generate 1-to-1 bill in integer paise |
| `GET` | `/api/bills/:id` | `waiter`, `manager` | Fetch bill with populated ticket |
| `POST` | `/api/bills/:id/split` | `waiter`, `manager` | Equal or custom/by-item (`422 SPLIT_MISMATCH`) |
| `POST` | `/api/bills/:id/payments` | `waiter`, `manager` | Sandbox payment (`cash \| card \| upi`) |
| `GET` | `/api/payments` | `waiter`, `manager` | Payment history |
| `GET` | `/api/ingredients` | `kitchen`, `manager` | Stock list |
| `POST` | `/api/ingredients` | `manager` | Create ingredient |
| `PATCH` | `/api/ingredients/:id/stock` | `kitchen`, `manager` | Adjust ingredient quantity |
| `GET` | `/api/reports/sales`, `/top-items`, `/kitchen-times` | `manager` | Sales & analytics |
