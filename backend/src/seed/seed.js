// Standalone seed script (`npm run seed`) that populates fictional demo data.
// WARNING: Clears existing collections before inserting; never run against real customer data.
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');
const connectDB = require('../config/db');
const {
  User,
  Ingredient,
  MenuItem,
  Table,
  Reservation,
  Ticket,
  Bill,
  Payment,
} = require('../models');

const DEMO_PASSWORD = 'Password@123';

async function seed() {
  await connectDB();

  console.log('Clearing existing fictional seed data...');
  await Promise.all([
    User.deleteMany({}),
    Ingredient.deleteMany({}),
    MenuItem.deleteMany({}),
    Table.deleteMany({}),
    Reservation.deleteMany({}),
    Ticket.deleteMany({}),
    Bill.deleteMany({}),
    Payment.deleteMany({}),
  ]);

  const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

  const [manager, waiter, kitchen, diner] = await User.insertMany([
    { name: 'Demo Manager', email: 'manager@demo.test', passwordHash, role: 'manager' },
    { name: 'Demo Waiter', email: 'waiter@demo.test', passwordHash, role: 'waiter' },
    { name: 'Demo Kitchen', email: 'kitchen@demo.test', passwordHash, role: 'kitchen' },
    { name: 'Demo Diner', email: 'diner@demo.test', passwordHash, role: 'diner' },
  ]);

  const ingredients = await Ingredient.insertMany([
    { name: 'Paneer', unit: 'g', quantity: 5000, lowStockThreshold: 500 },
    { name: 'Chicken', unit: 'g', quantity: 6000, lowStockThreshold: 800 },
    { name: 'Tomato Puree', unit: 'ml', quantity: 4000, lowStockThreshold: 500 },
    { name: 'Basmati Rice', unit: 'g', quantity: 8000, lowStockThreshold: 1000 },
    { name: 'Flour', unit: 'g', quantity: 7000, lowStockThreshold: 1000 },
    { name: 'Butter', unit: 'g', quantity: 2000, lowStockThreshold: 300 },
    { name: 'Mozzarella', unit: 'g', quantity: 3000, lowStockThreshold: 400 },
    { name: 'Fresh Basil', unit: 'g', quantity: 400, lowStockThreshold: 50 },
    { name: 'Mango Pulp', unit: 'ml', quantity: 2500, lowStockThreshold: 300 },
    { name: 'Truffle Oil', unit: 'ml', quantity: 0, lowStockThreshold: 50 }, // deliberately out of stock
  ]);

  const ingByName = Object.fromEntries(ingredients.map((i) => [i.name, i._id]));

  const spiceGroup = {
    name: 'Spice Level',
    required: true,
    multiSelect: false,
    options: [
      { label: 'Mild', extraPrice: 0 },
      { label: 'Medium', extraPrice: 0 },
      { label: 'Hot', extraPrice: 0 },
    ],
  };

  const addonGroup = {
    name: 'Add-ons',
    required: false,
    multiSelect: true,
    options: [
      { label: 'Extra Cheese', extraPrice: 4000 },
      { label: 'Garlic Butter', extraPrice: 2500 },
    ],
  };

  const menuData = [
    // Starters
    { name: 'Paneer Tikka', category: 'Starters', price: 28000, allergens: ['dairy'], modifierGroups: [spiceGroup], recipe: [{ ingredientId: ingByName['Paneer'], qtyPerServing: 200 }], prepTimeMins: 15 },
    { name: 'Chicken Tikka', category: 'Starters', price: 32000, allergens: [], modifierGroups: [spiceGroup], recipe: [{ ingredientId: ingByName['Chicken'], qtyPerServing: 200 }], prepTimeMins: 18 },
    { name: 'Crispy Corn', category: 'Starters', price: 21000, allergens: [], modifierGroups: [spiceGroup], recipe: [], prepTimeMins: 12 },
    { name: 'Veg Spring Rolls', category: 'Starters', price: 19500, allergens: ['gluten'], modifierGroups: [], recipe: [], prepTimeMins: 12 },
    { name: 'Garlic Bread', category: 'Starters', price: 16000, allergens: ['gluten', 'dairy'], modifierGroups: [addonGroup], recipe: [{ ingredientId: ingByName['Butter'], qtyPerServing: 30 }], prepTimeMins: 10 },
    // Mains
    { name: 'Butter Chicken', category: 'Mains', price: 38000, allergens: ['dairy'], modifierGroups: [spiceGroup], recipe: [{ ingredientId: ingByName['Chicken'], qtyPerServing: 250 }, { ingredientId: ingByName['Tomato Puree'], qtyPerServing: 150 }], prepTimeMins: 22 },
    { name: 'Paneer Butter Masala', category: 'Mains', price: 34000, allergens: ['dairy'], modifierGroups: [spiceGroup], recipe: [{ ingredientId: ingByName['Paneer'], qtyPerServing: 200 }, { ingredientId: ingByName['Butter'], qtyPerServing: 40 }], prepTimeMins: 20 },
    { name: 'Dal Makhani', category: 'Mains', price: 29000, allergens: ['dairy'], modifierGroups: [], recipe: [{ ingredientId: ingByName['Butter'], qtyPerServing: 50 }], prepTimeMins: 20 },
    { name: 'Veg Biryani', category: 'Mains', price: 27000, allergens: ['dairy'], modifierGroups: [spiceGroup], recipe: [{ ingredientId: ingByName['Basmati Rice'], qtyPerServing: 220 }], prepTimeMins: 25 },
    { name: 'Chicken Biryani', category: 'Mains', price: 33000, allergens: ['dairy'], modifierGroups: [spiceGroup], recipe: [{ ingredientId: ingByName['Basmati Rice'], qtyPerServing: 220 }, { ingredientId: ingByName['Chicken'], qtyPerServing: 200 }], prepTimeMins: 28 },
    // Breads & Pizza
    { name: 'Butter Naan', category: 'Breads', price: 6500, allergens: ['gluten', 'dairy'], modifierGroups: [], recipe: [{ ingredientId: ingByName['Flour'], qtyPerServing: 100 }, { ingredientId: ingByName['Butter'], qtyPerServing: 15 }], prepTimeMins: 8 },
    { name: 'Garlic Naan', category: 'Breads', price: 8000, allergens: ['gluten', 'dairy'], modifierGroups: [], recipe: [{ ingredientId: ingByName['Flour'], qtyPerServing: 100 }], prepTimeMins: 8 },
    { name: 'Tandoori Roti', category: 'Breads', price: 4500, allergens: ['gluten'], modifierGroups: [], recipe: [{ ingredientId: ingByName['Flour'], qtyPerServing: 90 }], prepTimeMins: 7 },
    { name: 'Margherita Pizza', category: 'Breads', price: 36000, allergens: ['gluten', 'dairy'], modifierGroups: [addonGroup], recipe: [{ ingredientId: ingByName['Mozzarella'], qtyPerServing: 150 }, { ingredientId: ingByName['Fresh Basil'], qtyPerServing: 10 }], prepTimeMins: 16 },
    { name: 'Truffle Mushroom Pizza', category: 'Breads', price: 45000, isAvailable: false, description: 'Temporarily sold out (Truffle Oil out of stock)', allergens: ['gluten', 'dairy'], modifierGroups: [addonGroup], recipe: [{ ingredientId: ingByName['Truffle Oil'], qtyPerServing: 10 }], prepTimeMins: 18 },
    // Drinks
    { name: 'Mango Lassi', category: 'Drinks', price: 14000, allergens: ['dairy'], modifierGroups: [], recipe: [{ ingredientId: ingByName['Mango Pulp'], qtyPerServing: 120 }], prepTimeMins: 5 },
    { name: 'Fresh Lime Soda', category: 'Drinks', price: 9000, allergens: [], modifierGroups: [], recipe: [], prepTimeMins: 4 },
    { name: 'Masala Chai', category: 'Drinks', price: 7000, allergens: ['dairy'], modifierGroups: [], recipe: [], prepTimeMins: 6 },
    { name: 'Cold Coffee', category: 'Drinks', price: 15000, allergens: ['dairy'], modifierGroups: [], recipe: [], prepTimeMins: 5 },
    { name: 'Mineral Water', category: 'Drinks', price: 4000, allergens: [], modifierGroups: [], recipe: [], prepTimeMins: 1 },
    // Desserts
    { name: 'Gulab Jamun', category: 'Desserts', price: 13000, allergens: ['dairy', 'gluten'], modifierGroups: [], recipe: [], prepTimeMins: 8 },
    { name: 'Chocolate Brownie', category: 'Desserts', price: 18000, allergens: ['dairy', 'gluten', 'nuts'], modifierGroups: [], recipe: [], prepTimeMins: 10 },
    { name: 'Rasmalai', category: 'Desserts', price: 15000, allergens: ['dairy', 'nuts'], modifierGroups: [], recipe: [], prepTimeMins: 6 },
    { name: 'Vanilla Ice Cream', category: 'Desserts', price: 11000, allergens: ['dairy'], modifierGroups: [], recipe: [], prepTimeMins: 3 },
    { name: 'Gajar Halwa', category: 'Desserts', price: 16000, allergens: ['dairy', 'nuts'], modifierGroups: [], recipe: [], prepTimeMins: 8 },
  ];

  const menuItems = await MenuItem.insertMany(menuData);

  const tables = await Table.insertMany(
    Array.from({ length: 10 }, (_, idx) => ({
      number: idx + 1,
      capacity: idx < 4 ? 2 : idx < 8 ? 4 : 6,
      status: idx === 0 ? 'occupied' : idx === 1 ? 'reserved' : 'free',
    }))
  );

  await Reservation.create({
    tableId: tables[1]._id,
    customerName: 'Aarav Sharma',
    phone: '9876543210',
    dateTime: new Date(Date.now() + 60 * 60 * 1000),
    partySize: 2,
    status: 'booked',
    createdBy: waiter._id,
    statusHistory: [{ status: 'booked', changedBy: waiter._id, at: new Date() }],
  });

  const sampleTicket = await Ticket.create({
    tableId: tables[0]._id,
    waiterId: waiter._id,
    status: 'in_progress',
    statusHistory: [{ status: 'open', changedBy: waiter._id, at: new Date() }],
    lines: [
      {
        menuItemId: menuItems[0]._id,
        nameSnapshot: menuItems[0].name,
        priceSnapshot: menuItems[0].price,
        quantity: 2,
        modifiers: [{ groupName: 'Spice Level', optionLabel: 'Medium', extraPrice: 0 }],
        lineStatus: 'preparing',
        lineHistory: [
          { status: 'new', changedBy: waiter._id, at: new Date() },
          { status: 'preparing', changedBy: kitchen._id, at: new Date() },
        ],
      },
      {
        menuItemId: menuItems[10]._id,
        nameSnapshot: menuItems[10].name,
        priceSnapshot: menuItems[10].price,
        quantity: 3,
        modifiers: [],
        lineStatus: 'ready',
        lineHistory: [
          { status: 'new', changedBy: waiter._id, at: new Date() },
          { status: 'ready', changedBy: kitchen._id, at: new Date() },
        ],
      },
    ],
    notes: 'No onion on one paneer tikka portion',
  });

  await Table.findByIdAndUpdate(tables[0]._id, { currentTicketId: sampleTicket._id });

  const subtotal = 2 * menuItems[0].price + 3 * menuItems[10].price; // integer paise
  const taxAmount = Math.round(subtotal * 0.05);
  const total = subtotal + taxAmount;

  const sampleBill = await Bill.create({
    ticketId: sampleTicket._id,
    subtotal,
    taxAmount,
    discount: 0,
    total,
    splits: [{ label: 'Full Bill', amount: total, paid: false }],
    status: 'open',
  });

  console.log('Seed complete!');
  console.log('Demo accounts (password for all:', DEMO_PASSWORD + '):');
  console.log(`  manager@demo.test | waiter@demo.test | kitchen@demo.test | diner@demo.test`);
  console.log(
    `Created: ${ingredients.length} ingredients, ${menuItems.length} menu items (1 sold out), ${tables.length} tables, 1 reservation, 1 ticket, 1 bill (${sampleBill._id}), 0 payments.`
  );

  await mongoose.disconnect();
}

seed().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});

