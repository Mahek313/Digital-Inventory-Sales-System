const express = require('express');
const { db, inTransaction } = require('../db');
const { fail } = require('../errors');
const { bodyObject, rejectUnknown, number, text, dateFilter } = require('../validation');

const router = express.Router();
const columns = 'sale_id, product_id, item_name, quantity, price_per_unit, total_amount, timestamp';

router.get('/', (req, res) => {
  const { from, to } = dateFilter(req.query);
  const clauses = [];
  const params = [];
  if (from) { clauses.push('date(timestamp) >= ?'); params.push(from); }
  if (to) { clauses.push('date(timestamp) <= ?'); params.push(to); }
  const where = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const data = db.prepare(`SELECT ${columns} FROM sales ${where} ORDER BY timestamp DESC, sale_id DESC`).all(...params);
  res.json({ success: true, data, filters: { from: from || null, to: to || null }, date_filter_supported: true });
});

router.post('/', (req, res) => {
  const body = bodyObject(req.body);
  rejectUnknown(body, ['product_id', 'item_name', 'quantity', 'price_per_unit']);
  const product_id = number(body.product_id, 'product_id', { required: true, min: 1, integer: true });
  const item_name = text(body.item_name, 'item_name', { required: true, max: 200 });
  const quantity = number(body.quantity, 'quantity', { required: true, min: 1, integer: true });
  const price_per_unit = number(body.price_per_unit, 'price_per_unit', { required: true, min: 0 });
  const total_amount = Math.round((quantity * price_per_unit + Number.EPSILON) * 100) / 100;
  const timestamp = new Date().toISOString();

  const row = inTransaction(() => {
    if (!db.prepare('SELECT 1 FROM products WHERE product_id = ?').get(product_id)) fail(404, 'RESOURCE_NOT_FOUND', 'Product not found.');
    const update = db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ? AND stock_quantity >= ?').run(quantity, product_id, quantity);
    if (Number(update.changes) !== 1) fail(400, 'INSUFFICIENT_STOCK', 'Insufficient stock available.');
    const result = db.prepare('INSERT INTO sales (product_id, item_name, quantity, price_per_unit, total_amount, timestamp) VALUES (?, ?, ?, ?, ?, ?)')
      .run(product_id, item_name, quantity, price_per_unit, total_amount, timestamp);
    return db.prepare(`SELECT ${columns} FROM sales WHERE sale_id = ?`).get(Number(result.lastInsertRowid));
  });
  res.status(201).json({ success: true, data: row });
});

module.exports = router;
