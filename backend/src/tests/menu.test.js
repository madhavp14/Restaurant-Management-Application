// Integration tests for the Menu API (/api/menu).
// Uses an isolated database (restaurant_integration_test_db) so restaurant_test_db is untouched.
process.env.NODE_ENV = 'test';
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const request = require('supertest');
const app = require('../app');
const env = require('../config/env');
const { User, MenuItem, Ingredient } = require('../models');
const { COOKIE_NAME } = require('../middleware/auth');

const TEST_DB_URI = 'mongodb://127.0.0.1:27017/restaurant_integration_test_db';
const MISSING_ID = '507f1f77bcf86cd799439099';
const TEST_PASSWORD = 'TestPassword@123';

let dbConnected = false;
let managerCookie;
let waiterCookie;
let kitchenCookie;
let dinerCookie;
let paneerIngredient;
let createdItemId;

function signCookie(user) {
  const token = jwt.sign({ sub: user._id.toString(), role: user.role }, env.JWT_SECRET);
  return `${COOKIE_NAME}=${token}`;
}

describe('Menu API integration tests', () => {
  beforeAll(async () => {
    await mongoose.connect(TEST_DB_URI, { serverSelectionTimeoutMS: 5000 });
    if (mongoose.connection.name !== 'restaurant_integration_test_db') {
      throw new Error(`Unsafe test database: ${mongoose.connection.name}`);
    }
    dbConnected = true;

    await Promise.all([
      User.deleteMany({}),
      MenuItem.deleteMany({}),
      Ingredient.deleteMany({}),
    ]);

    const passwordHash = await bcrypt.hash(TEST_PASSWORD, 10);
    const [manager, waiter, kitchen, diner] = await User.insertMany([
      { name: 'Test Manager', email: 'menu.manager@test.local', passwordHash, role: 'manager' },
      { name: 'Test Waiter', email: 'menu.waiter@test.local', passwordHash, role: 'waiter' },
      { name: 'Test Kitchen', email: 'menu.kitchen@test.local', passwordHash, role: 'kitchen' },
      { name: 'Test Diner', email: 'menu.diner@test.local', passwordHash, role: 'diner' },
    ]);

    // Real login flow to verify httpOnly token cookie for manager access
    const loginRes = await request(app)
      .post('/api/auth/login')
      .send({ email: manager.email, password: TEST_PASSWORD });
    expect(loginRes.status).toBe(200);
    const setCookieHeader = loginRes.headers['set-cookie'];
    expect(setCookieHeader).toBeDefined();
    managerCookie = setCookieHeader[0].split(';')[0];

    waiterCookie = signCookie(waiter);
    kitchenCookie = signCookie(kitchen);
    dinerCookie = signCookie(diner);

    paneerIngredient = await Ingredient.create({
      name: 'Menu Test Paneer',
      unit: 'g',
      quantity: 2000,
      lowStockThreshold: 200,
    });

    await MenuItem.insertMany([
      {
        name: 'Paneer Tikka',
        description: 'Chargrilled spiced cottage cheese',
        category: 'Starters',
        price: 28000,
        isAvailable: true,
        allergens: ['dairy'],
      },
      {
        name: 'Truffle Mushroom Pizza',
        description: 'Wood-fired pizza',
        category: 'Breads',
        price: 45000,
        isAvailable: false,
        allergens: ['gluten', 'dairy'],
      },
    ]);
  });

  afterAll(async () => {
    if (dbConnected) {
      await Promise.all([
        User.deleteMany({}),
        MenuItem.deleteMany({}),
        Ingredient.deleteMany({}),
      ]);
      await mongoose.disconnect();
    }
  });

  // --- Query validation & unauthenticated guards ---
  test('GET /api/menu with invalid isAvailable query returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/menu?isAvailable=maybe');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('GET /api/menu with unknown query parameter returns 400 VALIDATION_ERROR', async () => {
    const res = await request(app).get('/api/menu?unknownParam=1');
    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/menu without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .post('/api/menu')
      .send({ name: 'Test Dish', category: 'Starters', price: 15000 });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('PUT /api/menu/:id without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .put(`/api/menu/${MISSING_ID}`)
      .send({ name: 'Updated Dish' });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('PATCH /api/menu/:id/availability without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app)
      .patch(`/api/menu/${MISSING_ID}/availability`)
      .send({ isAvailable: false });
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  test('DELETE /api/menu/:id without authentication returns 401 UNAUTHORIZED', async () => {
    const res = await request(app).delete(`/api/menu/${MISSING_ID}`);
    expect(res.status).toBe(401);
    expect(res.body.error.code).toBe('UNAUTHORIZED');
  });

  // --- Public GET filtering ---
  test('GET /api/menu returns all menu items', async () => {
    const res = await request(app).get('/api/menu');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.items).toHaveLength(2);
  });

  test('GET /api/menu filters by search (case-insensitive)', async () => {
    const res = await request(app).get('/api/menu?search=paneer');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].name).toBe('Paneer Tikka');
  });

  test('GET /api/menu filters by category', async () => {
    const res = await request(app).get('/api/menu?category=Starters');
    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].category).toBe('Starters');
  });

  test('GET /api/menu filters by availability (true and false)', async () => {
    const soldOut = await request(app).get('/api/menu?isAvailable=false');
    expect(soldOut.status).toBe(200);
    expect(soldOut.body.data.items).toHaveLength(1);
    expect(soldOut.body.data.items[0].name).toBe('Truffle Mushroom Pizza');

    const available = await request(app).get('/api/menu?isAvailable=true');
    expect(available.status).toBe(200);
    expect(available.body.data.items).toHaveLength(1);
    expect(available.body.data.items[0].name).toBe('Paneer Tikka');
  });

  // --- Manager CRUD lifecycle ---
  test('POST /api/menu creates a valid item with integer paise, modifiers, and recipe', async () => {
    const res = await request(app)
      .post('/api/menu')
      .set('Cookie', [managerCookie])
      .send({
        name: 'Paneer Butter Masala',
        description: 'Rich tomato gravy',
        category: 'Mains',
        price: 34000,
        allergens: ['dairy'],
        modifierGroups: [
          {
            name: 'Spice Level',
            required: true,
            multiSelect: false,
            options: [
              { label: 'Mild', extraPrice: 0 },
              { label: 'Hot', extraPrice: 0 },
            ],
          },
        ],
        recipe: [{ ingredientId: paneerIngredient._id.toString(), qtyPerServing: 200 }],
        prepTimeMins: 20,
      });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.item.price).toBe(34000);
    expect(res.body.data.item.isAvailable).toBe(true);
    createdItemId = res.body.data.item._id;
  });

  test('POST /api/menu rejects invalid body (float price, duplicate modifier groups/options)', async () => {
    const floatRes = await request(app)
      .post('/api/menu')
      .set('Cookie', [managerCookie])
      .send({ name: 'Tea', category: 'Drinks', price: 70.5 });
    expect(floatRes.status).toBe(400);
    expect(floatRes.body.error.code).toBe('VALIDATION_ERROR');

    const dupGroupRes = await request(app)
      .post('/api/menu')
      .set('Cookie', [managerCookie])
      .send({
        name: 'Soup',
        category: 'Starters',
        price: 12000,
        modifierGroups: [
          { name: 'Size', options: [{ label: 'Small' }] },
          { name: 'Size', options: [{ label: 'Large' }] },
        ],
      });
    expect(dupGroupRes.status).toBe(400);
    expect(dupGroupRes.body.error.code).toBe('VALIDATION_ERROR');

    const dupOptionRes = await request(app)
      .post('/api/menu')
      .set('Cookie', [managerCookie])
      .send({
        name: 'Soup',
        category: 'Starters',
        price: 12000,
        modifierGroups: [
          { name: 'Size', options: [{ label: 'Small' }, { label: 'Small' }] },
        ],
      });
    expect(dupOptionRes.status).toBe(400);
    expect(dupOptionRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('PUT /api/menu/:id updates an existing item and returns 404 for missing ID', async () => {
    const res = await request(app)
      .put(`/api/menu/${createdItemId}`)
      .set('Cookie', [managerCookie])
      .send({ price: 36000, description: 'Updated creamy gravy' });
    expect(res.status).toBe(200);
    expect(res.body.data.item.price).toBe(36000);
    expect(res.body.data.item.description).toBe('Updated creamy gravy');

    const emptyRes = await request(app)
      .put(`/api/menu/${createdItemId}`)
      .set('Cookie', [managerCookie])
      .send({});
    expect(emptyRes.status).toBe(400);
    expect(emptyRes.body.error.code).toBe('VALIDATION_ERROR');

    const missingRes = await request(app)
      .put(`/api/menu/${MISSING_ID}`)
      .set('Cookie', [managerCookie])
      .send({ price: 36000 });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('MENU_ITEM_NOT_FOUND');
  });

  test('PATCH /api/menu/:id/availability toggles availability and handles missing ID', async () => {
    const res = await request(app)
      .patch(`/api/menu/${createdItemId}/availability`)
      .set('Cookie', [managerCookie])
      .send({ isAvailable: false });
    expect(res.status).toBe(200);
    expect(res.body.data.item.isAvailable).toBe(false);

    const missingRes = await request(app)
      .patch(`/api/menu/${MISSING_ID}/availability`)
      .set('Cookie', [managerCookie])
      .send({ isAvailable: true });
    expect(missingRes.status).toBe(404);
    expect(missingRes.body.error.code).toBe('MENU_ITEM_NOT_FOUND');
  });

  test('DELETE /api/menu/:id deletes item and subsequent delete returns 404', async () => {
    const res = await request(app)
      .delete(`/api/menu/${createdItemId}`)
      .set('Cookie', [managerCookie]);
    expect(res.status).toBe(200);
    expect(res.body.data.item._id).toBe(createdItemId);

    const againRes = await request(app)
      .delete(`/api/menu/${createdItemId}`)
      .set('Cookie', [managerCookie]);
    expect(againRes.status).toBe(404);
    expect(againRes.body.error.code).toBe('MENU_ITEM_NOT_FOUND');
  });

  // --- Role-based access control ---
  test('Non-manager roles receive 403 FORBIDDEN on write endpoints', async () => {
    for (const cookie of [waiterCookie, kitchenCookie, dinerCookie]) {
      const postRes = await request(app)
        .post('/api/menu')
        .set('Cookie', [cookie])
        .send({ name: 'Blocked', category: 'Drinks', price: 5000 });
      expect(postRes.status).toBe(403);
      expect(postRes.body.error.code).toBe('FORBIDDEN');

      const patchRes = await request(app)
        .patch(`/api/menu/${MISSING_ID}/availability`)
        .set('Cookie', [cookie])
        .send({ isAvailable: false });
      expect(patchRes.status).toBe(403);
      expect(patchRes.body.error.code).toBe('FORBIDDEN');
    }
  });
});
