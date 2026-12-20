# REST API Reference

Base URL: `/api`  
Response envelope: `{ "success": true|false, "data": ..., "error": null|{ "code", "message", "details?" } }`

## Implemented (Madhav P)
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

## Planned (Ramnath Bhat — mount in `backend/src/app.js`)
- `/api/menu` (`GET`, `POST`, `PUT /:id`, `PATCH /:id/availability`, `DELETE /:id`)
- `/api/tables` (`GET`, `POST`, `PATCH /:id/status`)
- `/api/reservations` (`GET`, `POST`, `PATCH /:id`, `POST /:id/seat`)
- `/api/tickets` (`GET`, `GET /:id`, `POST`, `POST /:id/lines`)

## Planned (Sandeep Raichur — mount in `backend/src/app.js`)
- `/api/kitchen/queue` (`GET`) & `/api/tickets/:id/lines/:lineId/status` (`PATCH`)
- `/api/tickets/:id/bill` (`POST`), `/api/bills/:id` (`GET`), `/api/bills/:id/split` (`POST`)
- `/api/bills/:id/payments` (`POST`), `/api/payments` (`GET`)
- `/api/ingredients` (`GET`, `POST`, `PATCH /:id/stock`)
- `/api/reports/sales`, `/api/reports/top-items`, `/api/reports/kitchen-times`

