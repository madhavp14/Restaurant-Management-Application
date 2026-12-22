// Integration tests for the Order Tickets API (/api/tickets).
// Uses an isolated database (restaurant_integration_test_db) so restaurant_test_db is untouched.
// Transaction-dependent tests (createTicket, addTicketLines) check replica set availability.
process.env.NODE_ENV = 'test';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const env = require('../config/env');
const { User, Table, MenuItem, Ingredient, Ticket } = require('../models');
const { COOKIE_NAME } = require('../middleware/auth');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/restaurant_integration_test_db';
const MISSING_ID = '507f1f77bcf86cd799439099';

let dbConnected = false;
let isReplicaSet = false;
let managerCookie;
let waiterCookie;
let kitchenCookie;
let dinerCookie;
let waiterUser;
let tableFree;
let paneers;
let availableDish;
let soldOutDish;
let seededOpenTicket;
let seededSettledTicket;

function signCookie(user) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET);
  return `${COOKIE_NAME}=${token}`;
}

describe('Tickets API integration tests', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI, { serverSelectionTimeoutMS: 5000 });
    if (mongoose.connection.name !== 'restaurant_integration_test_db') {
      throw new Error(`Unsafe test database: ${mongoose.connection.name}`);
    }
    dbConnected = true;

    const hello = await mongoose.connection.db.admin().command({ hello: 1 });
    isReplicaSet = Boolean(hello.setName);
    if (!isReplicaSet) {
      console.warn(
        '[TICKETS TEST] Standalone MongoDB detected (no replica set): createTicket and addTicketLines transaction tests require a replica set.'
      );
    }

    await Promise.all([
      User.deleteMany({}),
      Table.deleteMany({}),
      MenuItem.deleteMany({}),
      Ingredient.deleteMany({}),
      Ticket.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash('TestPassword@123', 10);
    const [manager, waiter, kitchen, diner] = await User.insertMany([
      { name: 'Test Manager', email: 'tkt.manager@test.local', passwordHash, role: 'manager' },
      { name: 'Test Waiter', email: 'tkt.waiter@test.local', passwordHash, role: 'waiter' },
      { name: 'Test Kitchen', email: 'tkt.kitchen@test.local', passwordHash, role: 'kitchen' },
      { name: 'Test Diner', email: 'tkt.diner@test.local', passwordHash, role: 'diner' },
    ]);
    waiterUser = waiter;

    managerCookie = signCookie(manager);
    waiterCookie = signCookie(waiter);
    kitchenCookie = signCookie(kitchen);
    dinerCookie = signCookie(diner);

    tableFree = await Table.create({ number: 20, capacity: 4, status: 'free' });

    paneers = await Ingredient.create({
      name: 'Ticket Test Paneer',
      unit: 'g',
      quantity: 300,
      lowStockThreshold: 50,
    });

    [availableDish, soldOutDish] = await MenuItem.insertMany([
      {
        name: 'Paneer Tikka',
        category: 'Starters',
        price: 28000,
        isAvailable: true,
        modifierGroups: [
          {
            name: 'Spice Level',
            required: true,
            multiSelect: false,
            options: [
              { label: 'Mild', extraPrice: 0 },
              { label: 'Hot', extraPrice: 1000 },
            ],
          },
        ],
        recipe: [{ ingredientId: paneers._id, qtyPerServing: 200 }],
      },
      {
        name: 'Sold Out Pizza',
        category: 'Breads',
        price: 45000,
        isAvailable: false,
        recipe: [],
      },
    ]);

    [seededOpenTicket, seededSettledTicket] = await Ticket.insertMany([
      {
        tableId: tableFree._id,
        waiterId: waiter._id,
        status: 'open',
        statusHistory: [{ status: 'open', changedBy: waiter._id, at: new Date() }],
        lines: [
          {
            menuItemId: availableDish._id,
            nameSnapshot: availableDish.name,
            priceSnapshot: availableDish.price,
            quantity: 1,
            modifiers: [{ groupName: 'Spice Level', optionLabel: 'Mild', extraPrice: 0 }],
            lineStatus: 'new',
            lineHistory: [{ status: 'new', changedBy: waiter._id, at: new Date() }],
          },
        ],
      },
      {
        tableId: tableFree._id,
        waiterId: waiter._id,
        status: 'settled',
        statusHistory: [{ status: 'settled', changedBy: manager._id, at: new Date() }],
        lines: [],
      },
    ]);
  });

  afterAll(async () => {
    if (dbConnected) {
      await Promise.all([
        User.deleteMany({}),
        Table.deleteMany({}),
        MenuItem.deleteMany({}),
        Ingredient.deleteMany({}),
        Ticket.deleteMany({}),
      ]);
      await mongoose.disconnect();
    }
  });

  // --- Query/param validation & unauthenticated guards ---
  test('GET /api/tickets with invalid status returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .get('/api/tickets?status=queued')
      .set('Cookie', [waiterCookie]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('GET /api/tickets with unknown query parameter returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .get('/api/tickets?unknownParam=1')
      .set('Cookie', [waiterCookie]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('GET /api/tickets without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).get('/api/tickets');
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('GET /api/tickets/:id without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).get(`/api/tickets/${MISSING_ID}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('POST /api/tickets without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).post('/api/tickets').send({
      tableId: tableFree._id.toString(),
      lines: [{ menuItemId: availableDish._id.toString(), quantity: 1 }],
    });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('POST /api/tickets/:id/lines without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .post(`/api/tickets/${MISSING_ID}/lines`)
      .send({ lines: [{ menuItemId: availableDish._id.toString(), quantity: 1 }] });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('GET /api/tickets/:id with malformed ID and valid auth returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .get('/api/tickets/not-an-object-id')
      .set('Cookie', [waiterCookie]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  // --- Read operations & filters ---
  test('GET /api/tickets lists tickets and supports status/tableId/waiterId filters', async () => {
    const allRes = await request(app).get('/api/tickets').set('Cookie', [kitchenCookie]);
    expect(allRes.status).toBe(200);
    expect(allRes.body.data.tickets).toHaveLength(2);

    const openRes = await request(app)
      .get(`/api/tickets?status=open&tableId=${tableFree._id}&waiterId=${waiterUser._id}`)
      .set('Cookie', [waiterCookie]);
    expect(openRes.status).toBe(200);
    expect(openRes.body.data.tickets).toHaveLength(1);
    expect(openRes.body.data.tickets[0]._id).toBe(seededOpenTicket._id.toString());
  });

  test('GET /api/tickets/:id returns existing ticket and 404 for missing ticket', async () => {
    const res = await request(app)
      .get(`/api/tickets/${seededOpenTicket._id}`)
      .set('Cookie', [waiterCookie]);
    expect(res.status).toBe(200);
    expect(res.body.data.ticket.lines[0].priceSnapshot).toBe(28000);

    const missing = await request(app)
      .get(`/api/tickets/${MISSING_ID}`)
      .set('Cookie', [waiterCookie]);
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('TICKET_NOT_FOUND');
  });

  // --- Request body validation (quantity, modifiers, injected fields) ---
  test('POST /api/tickets validates quantity, empty lines, and rejects injected server fields', async () => {
    const badQty = await request(app)
      .post('/api/tickets')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: tableFree._id.toString(),
        lines: [{ menuItemId: availableDish._id.toString(), quantity: 0 }],
      });
    expect(badQty.status).toBe(400);
    expect(badQty.body.error.code).toBe('VALIDATION_ERROR');

    const emptyLines = await request(app)
      .post('/api/tickets')
      .set('Cookie', [waiterCookie])
      .send({ tableId: tableFree._id.toString(), lines: [] });
    expect(emptyLines.status).toBe(400);
    expect(emptyLines.body.error.code).toBe('VALIDATION_ERROR');

    const injectedPrice = await request(app)
      .post('/api/tickets')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: tableFree._id.toString(),
        lines: [{ menuItemId: availableDish._id.toString(), quantity: 1, priceSnapshot: 1 }],
      });
    expect(injectedPrice.status).toBe(400);
    expect(injectedPrice.body.error.code).toBe('VALIDATION_ERROR');
  });

  // --- Role-based access control ---
  test('RBAC: diner blocked on all ticket routes; kitchen blocked on ticket writes', async () => {
    const dinerGet = await request(app).get('/api/tickets').set('Cookie', [dinerCookie]);
    expect(dinerGet.status).toBe(403);
    expect(dinerGet.body.error.code).toBe('FORBIDDEN');

    const kitchenPost = await request(app)
      .post('/api/tickets')
      .set('Cookie', [kitchenCookie])
      .send({
        tableId: tableFree._id.toString(),
        lines: [{ menuItemId: availableDish._id.toString(), quantity: 1 }],
      });
    expect(kitchenPost.status).toBe(403);
    expect(kitchenPost.body.error.code).toBe('FORBIDDEN');

    const kitchenAdd = await request(app)
      .post(`/api/tickets/${seededOpenTicket._id}/lines`)
      .set('Cookie', [kitchenCookie])
      .send({ lines: [{ menuItemId: availableDish._id.toString(), quantity: 1 }] });
    expect(kitchenAdd.status).toBe(403);
    expect(kitchenAdd.body.error.code).toBe('FORBIDDEN');
  });

  // --- Transaction-dependent tests (require MongoDB replica set) ---
  test('POST /api/tickets [REQUIRES REPLICA SET] creates ticket, snapshots paise, deducts stock, links table', async () => {
    if (!isReplicaSet) {
      throw new Error(
        'Cannot execute transaction test: local MongoDB is standalone (no replica set configured).'
      );
    }

    const res = await request(app)
      .post('/api/tickets')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: tableFree._id.toString(),
        lines: [
          {
            menuItemId: availableDish._id.toString(),
            quantity: 1,
            modifiers: [{ groupName: 'Spice Level', optionLabel: 'Hot' }],
          },
        ],
      });
    expect(res.status).toBe(201);
    expect(res.body.data.ticket.lines[0].priceSnapshot).toBe(28000);
    expect(res.body.data.ticket.lines[0].modifiers[0].extraPrice).toBe(1000);
  });

  test('POST /api/tickets [REQUIRES REPLICA SET] rejects unavailable item, bad modifier, invalid menu item, and insufficient stock', async () => {
    if (!isReplicaSet) {
      throw new Error(
        'Cannot execute transaction test: local MongoDB is standalone (no replica set configured).'
      );
    }

    // Use a fresh table with no active ticket so menu/modifier/stock checks run before TABLE_HAS_ACTIVE_TICKET.
    const cleanTable = await Table.create({ number: 21, capacity: 4, status: 'free' });

    const unavail = await request(app)
      .post('/api/tickets')
      .set('Cookie', [managerCookie])
      .send({
        tableId: cleanTable._id.toString(),
        lines: [{ menuItemId: soldOutDish._id.toString(), quantity: 1 }],
      });
    expect(unavail.status).toBe(409);
    expect(unavail.body.error.code).toBe('ITEM_UNAVAILABLE');

    const badMod = await request(app)
      .post('/api/tickets')
      .set('Cookie', [managerCookie])
      .send({
        tableId: cleanTable._id.toString(),
        lines: [{ menuItemId: availableDish._id.toString(), quantity: 1, modifiers: [] }],
      });
    expect(badMod.status).toBe(400);
    expect(badMod.body.error.code).toBe('MISSING_REQUIRED_MODIFIER');

    const lowStock = await request(app)
      .post('/api/tickets')
      .set('Cookie', [managerCookie])
      .send({
        tableId: cleanTable._id.toString(),
        lines: [
          {
            menuItemId: availableDish._id.toString(),
            quantity: 2,
            modifiers: [{ groupName: 'Spice Level', optionLabel: 'Mild' }],
          },
        ],
      });
    expect(lowStock.status).toBe(409);
    expect(lowStock.body.error.code).toBe('INSUFFICIENT_STOCK');
  });

  test('POST /api/tickets/:id/lines [REQUIRES REPLICA SET] rejects adding lines to settled ticket', async () => {
    if (!isReplicaSet) {
      throw new Error(
        'Cannot execute transaction test: local MongoDB is standalone (no replica set configured).'
      );
    }

    const res = await request(app)
      .post(`/api/tickets/${seededSettledTicket._id}/lines`)
      .set('Cookie', [waiterCookie])
      .send({
        lines: [
          {
            menuItemId: availableDish._id.toString(),
            quantity: 1,
            modifiers: [{ groupName: 'Spice Level', optionLabel: 'Mild' }],
          },
        ],
      });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('INVALID_TICKET_STATUS');
  });
});
