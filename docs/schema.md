# Database Schema (MongoDB / Mongoose)

All collections live in `backend/src/models/` with `{ timestamps: true }` (`createdAt`, `updatedAt`).  
All monetary values are stored as **integer paise** (`₹250.50 = 25050`).

| Collection | Key Fields & Constraints |
| --- | --- |
| `users` | `name`, `email` (unique), `passwordHash` (`select: false`), `role` (`diner \| waiter \| kitchen \| manager`), `isActive` |
| `menuItems` | `name`, `description`, `category`, `price` (paise), `isAvailable`, `allergens[]`, `modifierGroups[]`, `recipe[]` (`ingredientId`, `qtyPerServing`), `prepTimeMins` |
| `tables` | `number` (unique), `capacity`, `status` (`free \| reserved \| occupied \| needs_cleaning`), `currentTicketId` |
| `reservations` | `tableId`, `customerName`, `phone`, `dateTime`, `partySize`, `status` (`booked \| seated \| cancelled \| no_show`), `createdBy`, `statusHistory[]` |
| `tickets` | `tableId`, `waiterId`, `lines[]` (`menuItemId`, `nameSnapshot`, `priceSnapshot`, `quantity`, `modifiers[]`, `lineStatus`: `new \| preparing \| ready \| served`, `lineHistory[]`), `status`, `statusHistory[]`, `notes` |
| `bills` | `ticketId` (unique), `subtotal`, `taxAmount`, `discount`, `total` (all paise), `splits[]` (`label`, `amount`, `paid`), `status` (`open \| partially_paid \| paid`) |
| `payments` | `billId`, `splitIndex`, `amount` (paise), `method` (`cash \| card \| upi`), `reference`, `paidAt`, `recordedBy` |
| `ingredients` | `name` (unique), `unit` (`g \| ml \| pcs`), `quantity`, `lowStockThreshold` |

## Demo Accounts (`npm run seed`)
Password for all: `Password@123`
- `manager@demo.test` (manager)
- `waiter@demo.test` (waiter)
- `kitchen@demo.test` (kitchen)
- `diner@demo.test` (diner)

