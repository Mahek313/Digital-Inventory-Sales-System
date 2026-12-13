const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { db, databasePath } = require('./db');
const { fail, errorHandler } = require('./errors');

const app = express();
const port = Number(process.env.PORT || 3000);
const allowedOrigins = (process.env.CORS_ORIGIN || 'http://localhost:5173').split(',').map((origin) => origin.trim()).filter(Boolean);

app.use(cors({
  origin(origin, callback) {
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(null, false);
  },
}));
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok' } }));
app.use('/api/notifications', require('./routes/notifications'));
app.use('/api/products', require('./routes/products'));
app.use('/api/categories', require('./routes/categories'));
app.use('/api/suppliers', require('./routes/suppliers'));
app.use('/api/purchases', require('./routes/purchases'));
app.use('/api/sales', require('./routes/sales'));
app.use('/api/dashboard', require('./routes/dashboard'));
app.use('/api/reports', require('./routes/reports'));

app.use((_req, _res, next) => next(Object.assign(new Error('Route not found.'), { status: 404, code: 'ROUTE_NOT_FOUND' })));
app.use((error, req, res, next) => {
  if (error && error.status === 404 && error.code === 'ROUTE_NOT_FOUND') {
    return res.status(404).json({ success: false, error: { code: error.code, message: 'API endpoint not found.' } });
  }
  return next(error);
});
app.use(errorHandler);

const server = app.listen(port, () => {
  console.log(`Digital Inventory API listening on http://localhost:${port}`);
  console.log(`SQLite database: ${databasePath}`);
  console.log(`CORS allowed origins: ${allowedOrigins.join(', ')}`);
});

function shutdown() {
  server.close(() => {
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = { app, server };
