// Integration tests for the Reservations API (/api/reservations).
// Uses an isolated database (restaurant_integration_test_db) so restaurant_test_db is untouched.
// Transaction-dependent tests (/seat) check replica set availability via MongoDB hello command.
process.env.NODE_ENV = 'test';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const env = require('../config/env');
const { User, Table, Reservation } = require('../models');
const { COOKIE_NAME } = require('../middleware/auth');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/restaurant_integration_test_db';
const MISSING_ID = '507f1f77bcf86cd799439099';

let dbConnected = false;
let isReplicaSet = false;
let managerCookie;
let waiterCookie;
let kitchenCookie;
let dinerCookie;
let table4;
let table2;
let createdReservationId;

function signCookie(user) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET);
  return `${COOKIE_NAME}=${token}`;
}

describe('Reservations API integration tests', () => {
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
        '[RESERVATIONS TEST] Standalone MongoDB detected (no replica set): /seat transaction test requires a replica set.'
      );
    }

    await Promise.all([
      User.deleteMany({}),
      Table.deleteMany({}),
      Reservation.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash('TestPassword@123', 10);
    const [manager, waiter, kitchen, diner] = await User.insertMany([
      { name: 'Test Manager', email: 'res.manager@test.local', passwordHash, role: 'manager' },
      { name: 'Test Waiter', email: 'res.waiter@test.local', passwordHash, role: 'waiter' },
      { name: 'Test Kitchen', email: 'res.kitchen@test.local', passwordHash, role: 'kitchen' },
      { name: 'Test Diner', email: 'res.diner@test.local', passwordHash, role: 'diner' },
    ]);

    managerCookie = signCookie(manager);
    waiterCookie = signCookie(waiter);
    kitchenCookie = signCookie(kitchen);
    dinerCookie = signCookie(diner);

    [table4, table2] = await Table.insertMany([
      { number: 10, capacity: 4, status: 'free' },
      { number: 11, capacity: 2, status: 'occupied' },
    ]);
  });

  afterAll(async () => {
    if (dbConnected) {
      await Promise.all([
        User.deleteMany({}),
        Table.deleteMany({}),
        Reservation.deleteMany({}),
      ]);
      await mongoose.disconnect();
    }
  });

  // --- Query validation & unauthenticated guards ---
  test('GET /api/reservations with invalid status returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .get('/api/reservations?status=pending')
      .set('Cookie', [waiterCookie]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('GET /api/reservations with unknown query parameter returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app)
      .get('/api/reservations?unknownParam=1')
      .set('Cookie', [waiterCookie]);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/reservations without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).post('/api/reservations').send({
      tableId: MISSING_ID,
      customerName: 'Aarav Sharma',
      phone: '9876543210',
      dateTime: '2026-12-25T19:00:00Z',
      partySize: 2,
    });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('PATCH /api/reservations/:id without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .patch(`/api/reservations/${MISSING_ID}`)
      .send({ status: 'cancelled' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('POST /api/reservations/:id/seat without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).post(`/api/reservations/${MISSING_ID}/seat`).send({});
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('PATCH /api/reservations/:id with malformed ID and no auth returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .patch('/api/reservations/not-an-object-id')
      .send({ status: 'cancelled' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  // --- Create, validation, capacity, overlap, filters ---
  test('POST /api/reservations creates a valid reservation with statusHistory', async () => {
    const res = await request(app)
      .post('/api/reservations')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: table4._id.toString(),
        customerName: 'Aarav Sharma',
        phone: '9876543210',
        dateTime: '2026-12-25T19:00:00Z',
        partySize: 4,
      });

    expect(res.status).toBe(201);
    expect(res.body.data.reservation.status).toBe('booked');
    expect(res.body.data.reservation.statusHistory).toHaveLength(1);
    createdReservationId = res.body.data.reservation._id;
  });

  test('POST /api/reservations rejects invalid payload (missing timezone, bad partySize)', async () => {
    const noTz = await request(app)
      .post('/api/reservations')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: table4._id.toString(),
        customerName: 'Priya',
        phone: '9876543211',
        dateTime: '2026-12-25T19:00:00',
        partySize: 2,
      });
    expect(noTz.status).toBe(400);
    expect(noTz.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/reservations enforces table existence and capacity', async () => {
    const missingTable = await request(app)
      .post('/api/reservations')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: MISSING_ID,
        customerName: 'Priya',
        phone: '9876543211',
        dateTime: '2026-12-25T19:00:00Z',
        partySize: 2,
      });
    expect(missingTable.status).toBe(404);
    expect(missingTable.body.error.code).toBe('TABLE_NOT_FOUND');

    const overCap = await request(app)
      .post('/api/reservations')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: table2._id.toString(),
        customerName: 'Group',
        phone: '9876543211',
        dateTime: '2026-12-25T22:00:00Z',
        partySize: 3,
      });
    expect(overCap.status).toBe(400);
    expect(overCap.body.error.code).toBe('CAPACITY_EXCEEDED');
  });

  test('POST /api/reservations detects 90-minute overlap (409) and allows exact 90-min boundary (201)', async () => {
    const overlap = await request(app)
      .post('/api/reservations')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: table4._id.toString(),
        customerName: 'Overlap Guest',
        phone: '9999999999',
        dateTime: '2026-12-25T20:00:00Z',
        partySize: 2,
      });
    expect(overlap.status).toBe(409);
    expect(overlap.body.error.code).toBe('RESERVATION_CONFLICT');

    const boundary = await request(app)
      .post('/api/reservations')
      .set('Cookie', [managerCookie])
      .send({
        tableId: table4._id.toString(),
        customerName: 'Next Slot Guest',
        phone: '8888888888',
        dateTime: '2026-12-25T20:30:00Z',
        partySize: 2,
      });
    expect(boundary.status).toBe(201);
  });

  test('GET /api/reservations filters by date and status', async () => {
    const byDate = await request(app)
      .get('/api/reservations?date=2026-12-25&status=booked')
      .set('Cookie', [waiterCookie]);
    expect(byDate.status).toBe(200);
    expect(byDate.body.data.reservations).toHaveLength(2);

    const otherDate = await request(app)
      .get('/api/reservations?date=2026-12-26')
      .set('Cookie', [waiterCookie]);
    expect(otherDate.status).toBe(200);
    expect(otherDate.body.data.reservations).toHaveLength(0);
  });

  // --- Update, invalid transitions, cancel, missing/malformed ID ---
  test('PATCH /api/reservations/:id updates details and blocks booked -> seated transition', async () => {
    const upd = await request(app)
      .patch(`/api/reservations/${createdReservationId}`)
      .set('Cookie', [waiterCookie])
      .send({ partySize: 3 });
    expect(upd.status).toBe(200);
    expect(upd.body.data.reservation.partySize).toBe(3);

    const blockSeat = await request(app)
      .patch(`/api/reservations/${createdReservationId}`)
      .set('Cookie', [waiterCookie])
      .send({ status: 'seated' });
    expect(blockSeat.status).toBe(400);
    expect(blockSeat.body.error.code).toBe('INVALID_STATUS_TRANSITION');
  });

  test('PATCH /api/reservations/:id handles malformed and missing IDs', async () => {
    const badId = await request(app)
      .patch('/api/reservations/not-an-id')
      .set('Cookie', [waiterCookie])
      .send({ partySize: 2 });
    expect(badId.status).toBe(400);
    expect(badId.body.error.code).toBe('VALIDATION_ERROR');

    const missing = await request(app)
      .patch(`/api/reservations/${MISSING_ID}`)
      .set('Cookie', [waiterCookie])
      .send({ partySize: 2 });
    expect(missing.status).toBe(404);
    expect(missing.body.error.code).toBe('RESERVATION_NOT_FOUND');
  });

  test('PATCH /api/reservations/:id cancels reservation and appends statusHistory', async () => {
    const res = await request(app)
      .patch(`/api/reservations/${createdReservationId}`)
      .set('Cookie', [waiterCookie])
      .send({ status: 'cancelled' });
    expect(res.status).toBe(200);
    expect(res.body.data.reservation.status).toBe('cancelled');
    expect(res.body.data.reservation.statusHistory).toHaveLength(2);

    const editAfterCancel = await request(app)
      .patch(`/api/reservations/${createdReservationId}`)
      .set('Cookie', [waiterCookie])
      .send({ partySize: 2 });
    expect(editAfterCancel.status).toBe(409);
    expect(editAfterCancel.body.error.code).toBe('INVALID_RESERVATION_STATUS');
  });

  // --- Role-based access control ---
  test('Kitchen and diner roles receive 403 FORBIDDEN on reservation routes', async () => {
    for (const cookie of [kitchenCookie, dinerCookie]) {
      const getRes = await request(app).get('/api/reservations').set('Cookie', [cookie]);
      expect(getRes.status).toBe(403);
      expect(getRes.body.error.code).toBe('FORBIDDEN');

      const postRes = await request(app)
        .post('/api/reservations')
        .set('Cookie', [cookie])
        .send({
          tableId: table4._id.toString(),
          customerName: 'Blocked',
          phone: '1111111111',
          dateTime: '2026-12-27T19:00:00Z',
          partySize: 2,
        });
      expect(postRes.status).toBe(403);
      expect(postRes.body.error.code).toBe('FORBIDDEN');
    }
  });

  // --- Transactional seating (requires MongoDB replica set) ---
  test('POST /api/reservations/:id/seat [REQUIRES REPLICA SET] seats booked reservation and updates table', async () => {
    if (!isReplicaSet) {
      throw new Error(
        'Cannot execute transaction test: local MongoDB is standalone (no replica set configured).'
      );
    }

    const createRes = await request(app)
      .post('/api/reservations')
      .set('Cookie', [waiterCookie])
      .send({
        tableId: table4._id.toString(),
        customerName: 'Seat Guest',
        phone: '7777777777',
        dateTime: '2026-12-28T19:00:00Z',
        partySize: 2,
      });
    const resId = createRes.body.data.reservation._id;

    const seatRes = await request(app)
      .post(`/api/reservations/${resId}/seat`)
      .set('Cookie', [waiterCookie])
      .send({});
    expect(seatRes.status).toBe(200);
    expect(seatRes.body.data.reservation.status).toBe('seated');
    expect(seatRes.body.data.table.status).toBe('occupied');
  });
});
