const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const mongoSanitize = require('express-mongo-sanitize');
const env = require('./config/env');
const errorHandler = require('./middleware/errorHandler');
const AppError = require('./utils/AppError');
const authRoutes = require('./routes/auth.routes');
const usersRoutes = require('./routes/users.routes');

const app = express();

// --- Security & parsing middleware ---
app.use(helmet());
app.use(
  cors({
    origin: env.CLIENT_URL,
    credentials: true, // Required so browsers send the httpOnly JWT cookie
  })
);
app.use(express.json({ limit: '1mb' }));
app.use(cookieParser());
app.use(mongoSanitize()); // Strips $ / . keys to prevent NoSQL injection

// --- Health check ---
app.get('/api/health', (req, res) => {
  res.json({ success: true, data: { status: 'ok' }, error: null });
});

// --- Feature routes ---
app.use('/api/auth', authRoutes);
app.use('/api/users', usersRoutes);

// Ramnath Bhat routes: uncomment as added
// app.use('/api/menu', require('./routes/menu.routes'));
// app.use('/api/tables', require('./routes/tables.routes'));
// app.use('/api/reservations', require('./routes/reservations.routes'));
// app.use('/api/tickets', require('./routes/tickets.routes'));

// Sandeep Raichur routes: uncomment as added
// app.use('/api/kitchen', require('./routes/kitchen.routes'));
// app.use('/api/bills', require('./routes/bills.routes'));
// app.use('/api/payments', require('./routes/payments.routes'));
// app.use('/api/ingredients', require('./routes/ingredients.routes'));
// app.use('/api/reports', require('./routes/reports.routes'));

app.use((req, res, next) => {
  next(new AppError(404, 'NOT_FOUND', `Route not found: ${req.method} ${req.originalUrl}`));
});

app.use(errorHandler);

module.exports = app;

