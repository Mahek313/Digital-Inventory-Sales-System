const express = require('express');
const { db, inTransaction } = require('../db');
const { fail } = require('../errors');
const { bodyObject, rejectUnknown, number, text, dateFilter } = require('../validation');

const router = express.Router();
const columns = 'sale_id, product_id, item_name, quantity, price_per_unit, total_amount';

router.get('/', (req, res) => {
  if ('from' in req.query || 'to' in req.query) {
    dateFilter(req.query);
    fail(400, 'SALES_DATE_UNAVAILABLE', 'Sales have no timestamp column; date filtering is unavailable.');
  }
  res.json({ success: true, data: db.prepare(`SELECT ${columns} FROM sales ORDER BY sale_id DESC`).all(), date_filter_supported: false });
});

router.post('/', (req, res) => {
  const body = bodyObject(req.body);
  rejectUnknown(body, ['product_id', 'item_name', 'quantity', 'price_per_unit']);
  const product_id = number(body.product_id, 'product_id', { required: true, min: 1, integer: true });
  const item_name = text(body.item_name, 'item_name', { required: true, max: 200 });
  const quantity = number(body.quantity, 'quantity', { required: true, min: 1, integer: true });
  const price_per_unit = number(body.price_per_unit, 'price_per_unit', { required: true, min: 0 });
  const total_amount = Math.round((quantity * price_per_unit + Number.EPSILON) * 100) / 100;

  const row = inTransaction(() => {
    if (!db.prepare('SELECT 1 FROM products WHERE product_id = ?').get(product_id)) fail(404, 'RESOURCE_NOT_FOUND', 'Product not found.');
    const update = db.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ? AND stock_quantity >= ?').run(quantity, product_id, quantity);
    if (Number(update.changes) !== 1) fail(400, 'INSUFFICIENT_STOCK', 'Insufficient stock available.');
    const result = db.prepare('INSERT INTO sales (product_id, item_name, quantity, price_per_unit, total_amount) VALUES (?, ?, ?, ?, ?)')
      .run(product_id, item_name, quantity, price_per_unit, total_amount);
    return db.prepare(`SELECT ${columns} FROM sales WHERE sale_id = ?`).get(Number(result.lastInsertRowid));
  });
  res.status(201).json({ success: true, data: row });
});

module.exports = router;
