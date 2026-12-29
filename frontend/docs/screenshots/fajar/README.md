# Fajar Aziz — Frontend Module Screenshots

Live UI evidence for the Orders, Kitchen Display, Billing, Equal Split, Split by Item, and Sandbox Payment modules.

## Capture Environment

- **Captured on:** 2026-12-29
- **Frontend:** `https://restaurant-management-application-mu.vercel.app/`
- **Backend API:** `https://restaurant-management-application-j4ee.onrender.com/` (`/api/health` returned HTTP `200`)
- **Method:** Playwright MCP browser session against the running live deployment.
- **Roles used:** Demo Waiter (Orders and Billing) and Demo Kitchen (Kitchen Display).
- **Data:** Demo tables, menu items, orders, bills, splits, and sandbox payments only. No mocked UI or fabricated screenshots were used.

The live deployment was used because the local frontend/backend servers and local dependencies were not running.

## Screenshot Index

| File | Module | Viewport / output | Evidence summary |
| --- | --- | --- | --- |
| `orders.png` | Orders | 1440×900 viewport, full page (1425×992 PNG) | Active order cards across `New`, `Preparing`, `Ready`, and `Served` stages with waiter actions. |
| `orders-mobile.png` | Orders (mobile) | 375×812 viewport, full page (360×2128 PNG) | Single-column mobile order layout; no horizontal overflow. |
| `kitchen-display.png` | Kitchen Display | 1024×768 viewport, full page (1025×768 PNG) | Three-column KDS board with populated `New`, `Preparing`, and `Ready` columns. |
| `kitchen-display-mobile.png` | Kitchen Display (mobile, optional) | 375×812 viewport, full page (360×1371 PNG) | Stacked mobile KDS view; no horizontal overflow. |
| `billing.png` | Billing | 1440×900 viewport, full page (1425×1370 PNG) | Unpaid bill with items, quantities, unit prices, totals, payment summary, split panel, and sandbox checkout. |
| `equal-split.png` | Equal Split | 1440×900 viewport, full page (1425×1403 PNG) | Three-guest equal split reconciled to ₹700.00 and applied to the bill. |
| `split-by-item.png` | Split by Item | 1440×900 viewport, full page (1425×1552 PNG) | Item allocation across two guests reconciled to ₹700.00 and applied to the bill. |
| `sandbox-payment.png` | Sandbox Payment | 1440×900 viewport, full page (1425×1609 PNG) | Partial sandbox UPI payment recorded with confirmation and remaining balance. |

## Orders

- `orders.png` shows the **Order Management** screen with five demo tickets:
  - Table 8 `#17646A` — `Ready`
  - Table 7 `#17645D` — `Preparing`
  - Table 6 `#17644E` — `New`
  - Table 5 `#9054F0` — `Served`
  - Table 1 `#DECB64` — `Served`
- Status filters show `All 5`, `New 1`, `Preparing 1`, `Ready 1`, and `Served 2`.
- The waiter view shows card details, available actions (`Details`, and `Mark Served` for the ready ticket), and the `New Order` action.
- The three active orders (Tables 6, 7, and 8) were created through the actual **New Table Order** drawer during the capture session. The two `Served` tickets (Tables 5 and 1) were pre-existing demo data.
- `orders-mobile.png` shows the same module at a 375px viewport with stacked cards. Measured page width was `scrollWidth = 360` against `innerWidth = 375`, so no horizontal overflow was present.

## Kitchen Display

- `kitchen-display.png` was captured as the Demo Kitchen role at 1024×768.
- All three kitchen stages are populated at the same time:
  - `New`: Table 6 `#17644E`
  - `Preparing`: Table 7 `#17645D`
  - `Ready`: Table 8 `#17646A`
- Status transitions were advanced through the Kitchen Display controls during the session: Table 7 was moved to `Preparing`, and Table 8 was moved to `Preparing` then `Ready`.
- `kitchen-display-mobile.png` confirms the three columns stack cleanly at a 375px viewport with no horizontal overflow (`scrollWidth = 360` against `innerWidth = 375`).

## Billing

- `billing.png` shows Bill `#B-64CB` for Table 6 / Ticket `#17644E` in `Unpaid` state.
- The bill was generated from the order via the Orders **Generate Bill** action.
- Visible bill details:
  - Paneer Tikka (Mild), Qty `1`, Unit ₹280.00, Total ₹280.00
  - Butter Naan, Qty `2`, Unit ₹65.00, Total ₹130.00
  - Dal Makhani, Qty `1`, Unit ₹290.00, Total ₹290.00
  - Subtotal / Bill Total: ₹700.00
- Payment Summary shows 0% settled, Paid So Far ₹0.00, Remaining Balance ₹700.00, and Full Bill ₹700.00 due.
- The Split Bill and Sandbox Payment Checkout sections are visible and enabled.

## Equal Split

- `equal-split.png` shows the `Equal Split` mode after selecting **3 Guests** and applying the split allocation.
- Breakdown:
  - Guest 1: ₹233.34
  - Guest 2: ₹233.33
  - Guest 3: ₹233.33
  - Reconciled Total: ₹700.00
- Payment Summary shows the three active split shares (`Split 1`, `Split 2`, `Split 3`) with the reconciled remainder-safe paise distribution and ₹0.00 paid.
- This screenshot is an intermediate state; the same bill was later re-split by item for the next capture.

## Split by Item

- `split-by-item.png` shows the `Split by Item` tab with two guests and all items assigned.
- Allocation:
  - Guest 1: Paneer Tikka + Dal Makhani (2 items) = ₹570.00
  - Guest 2: 2× Butter Naan (1 item) = ₹130.00
- The panel displays `Reconciled` and `Allocated / Bill Total: ₹700.00 / ₹700.00`.
- After **Apply Split Allocation**, Payment Summary lists `Guest 1` ₹570.00 due and `Guest 2` ₹130.00 due.
- The sandbox payment form prefilled the selected split share of ₹570.00.

## Sandbox Payment

- `sandbox-payment.png` shows the state after recording a **sandbox UPI payment** of ₹570.00 for Guest 1 with reference `UPI-SANDBOX-016`.
- The form provides `CASH`, `CARD`, and `UPI` payment methods, an amount field, an optional sandbox reference field, and the `Record Sandbox Payment` action.
- Recorded result:
  - Bill status: `Partially Paid`
  - Settlement progress: `81% settled`
  - Paid So Far: ₹570.00
  - Remaining Balance: ₹130.00
  - Active Split Shares: Guest 1 `Paid`, Guest 2 `Due`
  - Recorded Payments: `UPI · Split 1 (UPI-SANDBOX-016)` — ₹570.00
  - Confirmation message: `Sandbox UPI payment of ₹570.00 recorded.`
- The form then updated to Guest 2's remaining ₹130.00 share. No real payment was processed; this was a sandbox/test tender recorded on the demo bill. The remaining balance was intentionally left unpaid to show the partial-payment state.

## Real-Time Integration Status

- During the capture session, the authenticated app header displayed **`Real-time sync`** on the live pages. In the frontend, that label is rendered when the shared Socket.io connection status is `connected`.
- Order creation, kitchen stage transitions, bill generation, split application, and sandbox payment all persisted through the live API and were reflected in the live UI across role switches and page navigation.
- **Not directly verified in this capture run:** the 5-second polling fallback, WebSocket frame inspection, and simultaneous cross-browser live push/toast behavior. Those should not be inferred from these screenshots alone.
- Existing `frontend/docs/implementation-notes.md` documents earlier Day 4 live Socket.io and polling-fallback verification; this README only claims what was observed during this capture session.

## Capture Notes

- Screenshots are sequential states of the same demo bill (`#B-64CB`), not simultaneous states. `billing.png` shows the initial unpaid bill; `equal-split.png` shows a temporary 3-way split; `split-by-item.png` shows the later 2-way item split; `sandbox-payment.png` shows the partial payment applied to that item split.
- The full-page desktop screenshots report 1425px content width because the 1440px viewport includes a 15px vertical scrollbar. Mobile full-page screenshots report 360px content width inside the 375px viewport.
- No login credentials, tokens, or secrets appear in any screenshot.
