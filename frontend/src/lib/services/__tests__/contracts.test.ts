import { describe, expect, it } from "vitest";
import { normalizeBill } from "@/lib/services/billing-service";
import { normalizeMenuItem, normalizeReservation } from "@/lib/services/management-service";
import { normalizeOrderTicket } from "@/lib/services/order-service";

describe("Backend API payload normalizers", () => {
  it("normalizes Ticket schema with populated tableId, lineStatus, modifiers, and statusHistory", () => {
    const ticket = normalizeOrderTicket({
      _id: "676900000000000000000001",
      tableId: { _id: "676900000000000000000010", number: 5, status: "occupied" },
      waiterId: { _id: "676900000000000000000020", name: "Demo Waiter" },
      status: "in_progress",
      lines: [
        {
          _id: "676900000000000000000031",
          menuItemId: "676900000000000000000041",
          nameSnapshot: "Paneer Tikka",
          priceSnapshot: 28000,
          quantity: 2,
          modifiers: [{ groupName: "Spice Level", optionLabel: "Medium", extraPrice: 1000 }],
          lineStatus: "preparing",
        },
      ],
      statusHistory: [{ status: "open", at: "2026-12-23T10:00:00.000Z" }],
      createdAt: "2026-12-23T10:00:00.000Z",
      updatedAt: "2026-12-23T10:02:00.000Z",
    });

    expect(ticket.tableId).toBe("676900000000000000000010");
    expect(ticket.tableNumber).toBe("5");
    expect(ticket.waiterName).toBe("Demo Waiter");
    expect(ticket.status).toBe("preparing");
    expect(ticket.items[0].status).toBe("preparing");
    expect(ticket.items[0].modifiers[0]).toEqual({
      groupName: "Spice Level",
      name: "Medium",
      pricePaise: 1000,
    });
    expect(ticket.totalPaise).toBe(58000);
    expect(ticket.statusHistory[0].changedAt).toBe("2026-12-23T10:00:00.000Z");
  });

  it("normalizes Bill schema with populated ticketId, taxAmount, discount, and split payment progress", () => {
    const bill = normalizeBill({
      _id: "676900000000000000000051",
      ticketId: {
        _id: "676900000000000000000001",
        tableId: { _id: "676900000000000000000010", number: 7 },
        lines: [
          {
            _id: "676900000000000000000031",
            nameSnapshot: "Butter Chicken",
            priceSnapshot: 38000,
            quantity: 1,
            modifiers: [],
          },
        ],
      },
      subtotal: 38000,
      taxAmount: 1900,
      discount: 0,
      total: 39900,
      splits: [
        { label: "Split 1", amount: 19950, paid: true },
        { label: "Split 2", amount: 19950, paid: false },
      ],
      status: "partially_paid",
    });

    expect(bill.tableNumber).toBe("7");
    expect(bill.items).toHaveLength(1);
    expect(bill.taxPaise).toBe(1900);
    expect(bill.paidPaise).toBe(19950);
    expect(bill.remainingPaise).toBe(19950);
    expect(bill.status).toBe("partial");
    expect(bill.splits[0].index).toBe(0);
    expect(bill.splits[1].index).toBe(1);
  });

  it("normalizes MenuItem modifier labels/extraPrice and Reservation booked status", () => {
    const item = normalizeMenuItem({
      _id: "m-1",
      name: "Garlic Bread",
      category: "Starters",
      price: 16000,
      modifierGroups: [
        {
          name: "Add-ons",
          required: false,
          options: [{ _id: "o-1", label: "Extra Cheese", extraPrice: 4000 }],
        },
      ],
    });
    expect(item.modifierGroups[0].options[0]).toEqual({
      id: "o-1",
      name: "Extra Cheese",
      pricePaise: 4000,
    });

    const reservation = normalizeReservation({
      _id: "r-1",
      tableId: "tbl-2",
      customerName: "Aarav Sharma",
      phone: "9876543210",
      dateTime: "2026-12-25T19:00:00.000Z",
      partySize: 2,
      status: "booked",
    });
    expect(reservation.status).toBe("confirmed");
    expect(reservation.guestName).toBe("Aarav Sharma");
    expect(reservation.guestPhone).toBe("9876543210");
  });
});
