const path = require('node:path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const express = require('express');
const cors = require('cors');
const { db, databasePath, withDatabase } = require('./db');
const { profiles, getDemoDatabase, closeDemoDatabases } = require('./demoProfiles');
const { fail, errorHandler } = require('./errors');
const { projectId } = require('./projectIdentity');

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

app.get('/api/health', (_req, res) => res.json({ success: true, data: { status: 'ok', service: 'stockwise-api', projectId } }));
app.use('/api/business-profiles', require('./routes/businessProfiles'));
app.use('/api', (req, res, next) => {
  const profileId = req.get('x-stockwise-business-profile') || req.query.profile;
  if (!profileId || profileId === 'existing') return next();
  if (!profiles.some(profile => profile.id === profileId)) {
    return res.status(400).json({ success: false, error: { code: 'INVALID_BUSINESS_PROFILE', message: 'Choose a supported business profile.' } });
  }
  try {
    const connection = getDemoDatabase(profileId);
    req.businessDatabase = connection;
    return withDatabase(connection, next);
  }
  catch (error) { return next(error); }
});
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

const server = app.listen(port, '127.0.0.1', () => {
  console.log(`Digital Inventory API listening on http://localhost:${port}`);
  console.log(`SQLite database: ${databasePath}`);
  console.log(`CORS allowed origins: ${allowedOrigins.join(', ')}`);
});
server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? `StockWise API could not start. Port ${port} is already in use. Stop the previous server or set PORT in .env.`
    : `StockWise API could not start: ${error.message}`);
  process.exitCode = 1;
  closeDemoDatabases();
  db.close();
});

function shutdown() {
  server.close(() => {
    closeDemoDatabases();
    db.close();
    process.exit(0);
  });
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);

module.exports = { app, server };
