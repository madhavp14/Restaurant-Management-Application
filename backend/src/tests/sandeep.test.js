// Jest + Supertest suite for Sandeep Raichur's assigned modules:
// Kitchen, Socket.io, Bills, Payments, Ingredients, and Reports.
process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test-secret-key-for-jest-only-123456';

const express = require('express');
const cookieParser = require('cookie-parser');
const jwt = require('jsonwebtoken');
const request = require('supertest');

const errorHandler = require('../middleware/errorHandler');
const kitchenRoutes = require('../routes/kitchen.routes');
const billsRoutes = require('../routes/bills.routes');
const paymentsRoutes = require('../routes/payments.routes');
const ingredientsRoutes = require('../routes/ingredients.routes');
const reportsRoutes = require('../routes/reports.routes');
const { buildEqualSplits, calculateTicketSubtotal } = require('../services/bills.service');
const { computeTicketStatus } = require('../services/kitchen.service');

jest.mock('../models', () => ({
  User: { findById: jest.fn() },
  Ticket: { find: jest.fn(), findById: jest.fn(), aggregate: jest.fn() },
  Bill: { findById: jest.fn(), findOne: jest.fn(), findOneAndUpdate: jest.fn(), create: jest.fn() },
  Payment: { find: jest.fn(), countDocuments: jest.fn(), create: jest.fn(), aggregate: jest.fn() },
  Table: { findByIdAndUpdate: jest.fn() },
  Ingredient: {
    find: jest.fn(),
    findOne: jest.fn(),
    findById: jest.fn(),
    findOneAndUpdate: jest.fn(),
    findByIdAndUpdate: jest.fn(),
    create: jest.fn(),
  },
}));

const { User, Ticket, Bill, Payment, Table, Ingredient } = require('../models');

const IDS = {
  manager: '507f1f77bcf86cd799439011',
  waiter: '507f1f77bcf86cd799439012',
  kitchen: '507f1f77bcf86cd799439013',
  diner: '507f1f77bcf86cd799439014',
  table: '507f1f77bcf86cd799439021',
  ticket: '507f1f77bcf86cd799439031',
  line: '507f1f77bcf86cd799439041',
  bill: '507f1f77bcf86cd799439051',
  ingredient: '507f1f77bcf86cd799439061',
  menuItem: '507f1f77bcf86cd799439071',
};

function makeCookie(role, id) {
  const token = jwt.sign({ sub: id, role }, process.env.JWT_SECRET, { expiresIn: '1h' });
  return `token=${token}`;
}

function createTestApp() {
  const app = express();
  const emitted = [];
  const mockIo = {
    to: jest.fn((room) => ({
      emit: jest.fn((event, payload) => emitted.push({ room, event, payload })),
    })),
  };

  app.set('io', mockIo);
  app.use(express.json());
  app.use(cookieParser());
  app.use('/api/kitchen', kitchenRoutes);
  app.use('/api/bills', billsRoutes);
  app.use('/api/payments', paymentsRoutes);
  app.use('/api/ingredients', ingredientsRoutes);
  app.use('/api/reports', reportsRoutes);
  app.use(errorHandler);

  return { app, emitted };
}

beforeEach(() => {
  jest.clearAllMocks();
  User.findById.mockImplementation((id) => {
    const map = {
      [IDS.manager]: { _id: IDS.manager, role: 'manager', isActive: true },
      [IDS.waiter]: { _id: IDS.waiter, role: 'waiter', isActive: true },
      [IDS.kitchen]: { _id: IDS.kitchen, role: 'kitchen', isActive: true },
      [IDS.diner]: { _id: IDS.diner, role: 'diner', isActive: true },
    };
    return Promise.resolve(map[id] || null);
  });
});

describe('Unit helpers: integer paise & ticket status', () => {
  test('buildEqualSplits splits ₹100 (10000 paise) among 3 without losing paise', () => {
    const splits = buildEqualSplits(10000, 3);
    expect(splits.map((s) => s.amount)).toEqual([3334, 3333, 3333]);
    expect(splits.reduce((sum, s) => sum + s.amount, 0)).toBe(10000);
  });

  test('calculateTicketSubtotal sums base price + modifiers * quantity in paise', () => {
    const subtotal = calculateTicketSubtotal({
      lines: [
        { priceSnapshot: 25000, quantity: 2, modifiers: [{ extraPrice: 3000 }] },
        { priceSnapshot: 12050, quantity: 1, modifiers: [] },
      ],
    });
    expect(subtotal).toBe(68050);
  });

  test('computeTicketStatus derives overall status from line statuses', () => {
    expect(computeTicketStatus([{ lineStatus: 'new' }])).toBe('open');
    expect(computeTicketStatus([{ lineStatus: 'preparing' }, { lineStatus: 'new' }])).toBe('in_progress');
    expect(computeTicketStatus([{ lineStatus: 'ready' }, { lineStatus: 'served' }])).toBe('ready');
    expect(computeTicketStatus([{ lineStatus: 'served' }])).toBe('served');
  });
});

describe('RBAC & Validation Guards', () => {
  test('GET /api/kitchen/queue requires auth (401) and blocks diner (403)', async () => {
    const { app } = createTestApp();

    const unauth = await request(app).get('/api/kitchen/queue');
    expect(unauth.status).toBe(401);

    const forbidden = await request(app)
      .get('/api/kitchen/queue')
      .set('Cookie', makeCookie('diner', IDS.diner));
    expect(forbidden.status).toBe(403);
  });

  test('GET /api/reports/sales blocks waiter (403) and rejects inverted date range (400)', async () => {
    const { app } = createTestApp();
    const forbidden = await request(app)
      .get('/api/reports/sales')
      .set('Cookie', makeCookie('waiter', IDS.waiter));
    expect(forbidden.status).toBe(403);

    const badRange = await request(app)
      .get('/api/reports/sales?from=2026-12-25&to=2026-12-20')
      .set('Cookie', makeCookie('manager', IDS.manager));
    expect(badRange.status).toBe(400);
    expect(badRange.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/ingredients blocks kitchen (403)', async () => {
    const { app } = createTestApp();
    const res = await request(app)
      .post('/api/ingredients')
      .set('Cookie', makeCookie('kitchen', IDS.kitchen))
      .send({ name: 'Paneer', unit: 'g', quantity: 500, lowStockThreshold: 100 });
    expect(res.status).toBe(403);
  });

  test('POST /api/bills/:id/split rejects float paise with 400 validation error', async () => {
    const { app } = createTestApp();
    const res = await request(app)
      .post(`/api/bills/${IDS.bill}/split`)
      .set('Cookie', makeCookie('waiter', IDS.waiter))
      .send({ mode: 'custom', splits: [{ label: 'A', amount: 100.5 }] });
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });
});

describe('Kitchen Stage Transitions & Socket.io', () => {
  test('Allows new -> preparing and emits ticket:updated to kitchen, waiter, table', async () => {
    const { app, emitted } = createTestApp();
    const lineDoc = {
      _id: IDS.line,
      lineStatus: 'new',
      lineHistory: [],
    };
    const ticketDoc = {
      _id: IDS.ticket,
      tableId: IDS.table,
      waiterId: IDS.waiter,
      status: 'open',
      statusHistory: [],
      lines: Object.assign([lineDoc], { id: () => lineDoc }),
      save: jest.fn().mockResolvedValue(true),
    };
    Ticket.findById.mockResolvedValue(ticketDoc);

    const res = await request(app)
      .patch(`/api/kitchen/tickets/${IDS.ticket}/lines/${IDS.line}/status`)
      .set('Cookie', makeCookie('kitchen', IDS.kitchen))
      .send({ status: 'preparing' });

    expect(res.status).toBe(200);
    expect(lineDoc.lineStatus).toBe('preparing');
    expect(ticketDoc.status).toBe('in_progress');
    expect(emitted.map((e) => e.room)).toEqual(['kitchen', `waiter:${IDS.waiter}`, `table:${IDS.table}`]);
    expect(emitted.every((e) => e.event === 'ticket:updated')).toBe(true);
  });

  test('Rejects skipping stage (new -> ready) with 400 INVALID_STAGE_TRANSITION', async () => {
    const { app } = createTestApp();
    const lineDoc = { _id: IDS.line, lineStatus: 'new', lineHistory: [] };
    Ticket.findById.mockResolvedValue({
      _id: IDS.ticket,
      status: 'open',
      lines: Object.assign([lineDoc], { id: () => lineDoc }),
    });

    const res = await request(app)
      .patch(`/api/kitchen/tickets/${IDS.ticket}/lines/${IDS.line}/status`)
      .set('Cookie', makeCookie('kitchen', IDS.kitchen))
      .send({ status: 'ready' });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_STAGE_TRANSITION');
  });
});

describe('Bills, Split Reconciliation & Payments', () => {
  test('POST /api/bills/tickets/:id/bill rejects cancelled tickets (400)', async () => {
    const { app } = createTestApp();
    Ticket.findById.mockResolvedValue({
      _id: IDS.ticket,
      status: 'cancelled',
      lines: [{ priceSnapshot: 10000, quantity: 1 }],
    });

    const res = await request(app)
      .post(`/api/bills/tickets/${IDS.ticket}/bill`)
      .set('Cookie', makeCookie('waiter', IDS.waiter))
      .send({});

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('TICKET_CANCELLED');
  });

  test('POST /api/bills/:id/split returns 422 when split sum != total', async () => {
    const { app } = createTestApp();
    Bill.findById.mockResolvedValue({
      _id: IDS.bill,
      total: 10000,
      status: 'open',
      splits: [],
    });

    const res = await request(app)
      .post(`/api/bills/${IDS.bill}/split`)
      .set('Cookie', makeCookie('waiter', IDS.waiter))
      .send({
        mode: 'by_item',
        splits: [
          { label: 'Guest 1', amount: 5000 },
          { label: 'Guest 2', amount: 4000 },
        ],
      });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('SPLIT_MISMATCH');
  });

  test('POST /api/bills/:id/payments rejects mismatched amount (422)', async () => {
    const { app } = createTestApp();
    Bill.findById.mockResolvedValue({
      _id: IDS.bill,
      status: 'open',
      splits: [{ label: 'Full Bill', amount: 10000, paid: false }],
    });

    const res = await request(app)
      .post(`/api/bills/${IDS.bill}/payments`)
      .set('Cookie', makeCookie('waiter', IDS.waiter))
      .send({ splitIndex: 0, amount: 9000, method: 'upi' });

    expect(res.status).toBe(422);
    expect(res.body.error.code).toBe('PAYMENT_AMOUNT_MISMATCH');
  });

  test('POST /api/bills/:id/payments blocks concurrent double-payment (409 SPLIT_ALREADY_PAID)', async () => {
    const { app } = createTestApp();
    Bill.findById.mockResolvedValue({
      _id: IDS.bill,
      status: 'open',
      splits: [{ label: 'Full Bill', amount: 10000, paid: false }],
    });
    Bill.findOneAndUpdate.mockResolvedValue(null);

    const res = await request(app)
      .post(`/api/bills/${IDS.bill}/payments`)
      .set('Cookie', makeCookie('waiter', IDS.waiter))
      .send({ splitIndex: 0, amount: 10000, method: 'upi' });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('SPLIT_ALREADY_PAID');
  });

  test('POST /api/bills/:id/payments settles ticket and frees table when all splits paid', async () => {
    const { app } = createTestApp();
    const claimedBill = {
      _id: IDS.bill,
      ticketId: IDS.ticket,
      status: 'open',
      splits: [{ label: 'Full Bill', amount: 10000, paid: true }],
      save: jest.fn().mockResolvedValue(true),
    };
    const ticketDoc = {
      _id: IDS.ticket,
      tableId: IDS.table,
      status: 'served',
      statusHistory: [],
      save: jest.fn().mockResolvedValue(true),
    };
    Bill.findById.mockResolvedValue({
      _id: IDS.bill,
      ticketId: IDS.ticket,
      status: 'open',
      splits: [{ label: 'Full Bill', amount: 10000, paid: false }],
    });
    Bill.findOneAndUpdate.mockResolvedValue(claimedBill);
    Ticket.findById.mockResolvedValue(ticketDoc);
    Payment.create.mockResolvedValue({ _id: 'pay1', amount: 10000, method: 'card' });
    Table.findByIdAndUpdate.mockResolvedValue({ _id: IDS.table, status: 'free' });

    const res = await request(app)
      .post(`/api/bills/${IDS.bill}/payments`)
      .set('Cookie', makeCookie('waiter', IDS.waiter))
      .send({ splitIndex: 0, amount: 10000, method: 'card', reference: 'TXN-123' });

    expect(res.status).toBe(201);
    expect(claimedBill.status).toBe('paid');
    expect(ticketDoc.status).toBe('settled');
    expect(Table.findByIdAndUpdate).toHaveBeenCalledWith(IDS.table, {
      status: 'free',
      currentTicketId: null,
    });
  });
});

describe('Ingredients & Reports', () => {
  test('PATCH /api/ingredients/:id/stock rejects negative resulting stock (400)', async () => {
    const { app } = createTestApp();
    Ingredient.findOneAndUpdate.mockResolvedValue(null);
    Ingredient.findById.mockResolvedValue({
      _id: IDS.ingredient,
      name: 'Paneer',
      unit: 'g',
      quantity: 100,
      lowStockThreshold: 50,
    });

    const res = await request(app)
      .patch(`/api/ingredients/${IDS.ingredient}/stock`)
      .set('Cookie', makeCookie('kitchen', IDS.kitchen))
      .send({ delta: -150 });

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  test('GET /api/reports/sales and /top-items aggregate paise totals for manager', async () => {
    const { app } = createTestApp();
    Payment.aggregate.mockResolvedValue([
      {
        totals: [{ totalRevenue: 25000, paymentCount: 2 }],
        byMethod: [
          { _id: 'upi', amount: 15000, count: 1 },
          { _id: 'cash', amount: 10000, count: 1 },
        ],
        daily: [{ date: '2026-12-21', revenue: 25000, count: 2 }],
      },
    ]);
    Ticket.aggregate.mockResolvedValue([
      {
        menuItemId: IDS.menuItem,
        name: 'Paneer Tikka',
        totalQuantity: 2,
        totalRevenue: 50000,
      },
    ]);

    const salesRes = await request(app)
      .get('/api/reports/sales?from=2026-12-21&to=2026-12-21')
      .set('Cookie', makeCookie('manager', IDS.manager));
    expect(salesRes.status).toBe(200);
    expect(salesRes.body.data.totalRevenue).toBe(25000);
    expect(salesRes.body.data.byMethod.upi.amount).toBe(15000);

    const topRes = await request(app)
      .get('/api/reports/top-items?limit=5')
      .set('Cookie', makeCookie('manager', IDS.manager));
    expect(topRes.status).toBe(200);
    expect(topRes.body.data.items[0].name).toBe('Paneer Tikka');
    expect(topRes.body.data.items[0].totalRevenue).toBe(50000);
  });
});
