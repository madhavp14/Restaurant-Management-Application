// Integration tests for the Tables API (/api/tables).
// Uses an isolated database (restaurant_integration_test_db) so restaurant_test_db is untouched.
process.env.NODE_ENV = 'test';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const env = require('../config/env');
const { User, Table } = require('../models');
const { COOKIE_NAME } = require('../middleware/auth');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/restaurant_integration_test_db';
const MISSING_ID = '507f1f77bcf86cd799439099';

let dbConnected = false;
let managerCookie;
let waiterCookie;
let kitchenCookie;
let dinerCookie;
let createdTableId;

function signCookie(user) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET);
  return `${COOKIE_NAME}=${token}`;
}

describe('Tables API integration tests', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI, { serverSelectionTimeoutMS: 5000 });
    if (mongoose.connection.name !== 'restaurant_integration_test_db') {
      throw new Error(`Unsafe test database: ${mongoose.connection.name}`);
    }
    dbConnected = true;

    await Promise.all([User.deleteMany({}), Table.deleteMany({})]);

    const passwordHash = await bcrypt.hash('TestPassword@123', 10);
    const [manager, waiter, kitchen, diner] = await User.insertMany([
      { name: 'Test Manager', email: 'tables.manager@test.local', passwordHash, role: 'manager' },
      { name: 'Test Waiter', email: 'tables.waiter@test.local', passwordHash, role: 'waiter' },
      { name: 'Test Kitchen', email: 'tables.kitchen@test.local', passwordHash, role: 'kitchen' },
      { name: 'Test Diner', email: 'tables.diner@test.local', passwordHash, role: 'diner' },
    ]);

    managerCookie = signCookie(manager);
    waiterCookie = signCookie(waiter);
    kitchenCookie = signCookie(kitchen);
    dinerCookie = signCookie(diner);

    await Table.insertMany([
      { number: 1, capacity: 2, status: 'occupied' },
      { number: 2, capacity: 4, status: 'free' },
    ]);
  });

  afterAll(async () => {
    if (dbConnected) {
      await Promise.all([User.deleteMany({}), Table.deleteMany({})]);
      await mongoose.disconnect();
    }
  });

  // --- Query validation & unauthenticated guards ---
  test('GET /api/tables with invalid status returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/tables?status=available');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('GET /api/tables with unknown query parameter returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/tables?unknownParam=1');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/tables without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).post('/api/tables').send({ number: 5, capacity: 4 });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('PATCH /api/tables/:id/status without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .patch(`/api/tables/${MISSING_ID}/status`)
      .send({ status: 'occupied' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('PATCH /api/tables/:id/status with malformed ID and no authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .patch('/api/tables/not-an-object-id/status')
      .send({ status: 'occupied' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  // --- Listing & filtering ---
  test('GET /api/tables returns all tables sorted by number', async () => {
    const res = await request(app).get('/api/tables');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.tables).toHaveLength(2);
    expect(res.body.data.tables.map((t) => t.number)).toEqual([1, 2]);
  });

  test('GET /api/tables filters by status', async () => {
    const freeRes = await request(app).get('/api/tables?status=free');
    expect(freeRes.status).toBe(200);
    expect(freeRes.body.data.tables).toHaveLength(1);
    expect(freeRes.body.data.tables[0].number).toBe(2);

    const occRes = await request(app).get('/api/tables?status=occupied');
    expect(occRes.status).toBe(200);
    expect(occRes.body.data.tables).toHaveLength(1);
    expect(occRes.body.data.tables[0].number).toBe(1);
  });

  // --- Create, duplicate, validation, update status, missing ---
  test('POST /api/tables creates a table with default status free', async () => {
    const res = await request(app)
      .post('/api/tables')
      .set('Cookie', [managerCookie])
      .send({ number: 3, capacity: 6 });
    expect(res.status).toBe(201);
    expect(res.body.data.table.number).toBe(3);
    expect(res.body.data.table.capacity).toBe(6);
    expect(res.body.data.table.status).toBe('free');
    createdTableId = res.body.data.table._id;
  });

  test('POST /api/tables rejects duplicate table number with 409 TABLE_NUMBER_EXISTS', async () => {
    const res = await request(app)
      .post('/api/tables')
      .set('Cookie', [managerCookie])
      .send({ number: 3, capacity: 4 });
    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('TABLE_NUMBER_EXISTS');
  });

  test('POST /api/tables rejects invalid table data with 400 VALIDATION_ERROR', async () => {
    const badCap = await request(app)
      .post('/api/tables')
      .set('Cookie', [managerCookie])
      .send({ number: 4, capacity: 31 });
    expect(badCap.status).toBe(400);
    expect(badCap.body.error.code).toBe('VALIDATION_ERROR');

    const badNum = await request(app)
      .post('/api/tables')
      .set('Cookie', [managerCookie])
      .send({ number: 0, capacity: 4 });
    expect(badNum.status).toBe(400);
    expect(badNum.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('PATCH /api/tables/:id/status updates status and returns 404 for missing table', async () => {
    const res = await request(app)
      .patch(`/api/tables/${createdTableId}/status`)
      .set('Cookie', [managerCookie])
      .send({ status: 'needs_cleaning' });
    expect(res.status).toBe(200);
    expect(res.body.data.table.status).toBe('needs_cleaning');

    const missingRes = await request(app)
      .patch(`/api/tables/${MISSING_ID}/status`)
      .set('Cookie', [managerCookie])
      .send({ status: 'free' });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('TABLE_NOT_FOUND');
  });

  // --- Role-based access control ---
  test('Non-manager roles receive 403 FORBIDDEN on table writes', async () => {
    for (const cookie of [waiterCookie, kitchenCookie, dinerCookie]) {
      const createRes = await request(app)
        .post('/api/tables')
        .set('Cookie', [cookie])
        .send({ number: 99, capacity: 4 });
      expect(createRes.status).toBe(403);
      expect(createRes.body.error.code).toBe('FORBIDDEN');

      const statusRes = await request(app)
        .patch(`/api/tables/${createdTableId}/status`)
        .set('Cookie', [cookie])
        .send({ status: 'free' });
      expect(statusRes.status).toBe(403);
      expect(statusRes.body.error.code).toBe('FORBIDDEN');
    }
  });
});
