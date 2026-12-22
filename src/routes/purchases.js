
const express = require('express');
const { db, inTransaction } = require('../db');
const { fail } = require('../errors');
const {
  bodyObject,
  rejectUnknown,
  number,
  text,
  idParam,
  dateFilter
} = require('../validation');

const router = express.Router();

const columns =
  'purchase_id, product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes';

router.get('/', (req, res) => {
  const { from, to } = dateFilter(req.query);

  const where = [];
  const params = [];

  if (from) { where.push('date(timestamp) >= ?'); params.push(from); }
  if (to) { where.push('date(timestamp) <= ?'); params.push(to); }

  const suffix = where.length
    ? ` WHERE ${where.join(' AND ')}`
    : '';

  const data = db.prepare(
    `SELECT ${columns} FROM purchases${suffix} ORDER BY timestamp DESC, purchase_id DESC`
  ).all(...params);

  res.json({
    success: true,
    data,
    filters: {
      from: from || null,
      to: to || null
    }
  });
});

router.post('/', (req, res) => {
  const body = bodyObject(req.body);

  rejectUnknown(body, [
    'product_id',
    'supplier_id',
    'quantity',
    'purchase_price',
    'notes'
  ]);

  const product_id = number(body.product_id, 'product_id', {
    required: true,
    min: 1,
    integer: true
  });

  const supplier_id = body.supplier_id === undefined
    ? 0
    : number(body.supplier_id, 'supplier_id', {
        required: true,
        min: 1,
        integer: true
      });

  const quantity = number(body.quantity, 'quantity', {
    required: true,
    min: 1,
    integer: true
  });

  const purchase_price = number(body.purchase_price, 'purchase_price', {
    required: true,
    min: 0
  });

  let notes = body.notes ?? null;

  if (notes !== null) {
    notes = text(notes, 'notes', { max: 2000 });
  }

  const total_cost = Math.round(
    (quantity * purchase_price + Number.EPSILON) * 100
  ) / 100;
  const timestamp = new Date().toISOString();

  const row = inTransaction(() => {
    const product = db.prepare(
      'SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?'
    ).get(product_id);

    if (!product) {
      fail(404, 'RESOURCE_NOT_FOUND', 'Product not found.');
    }

    if (
      supplier_id > 0 &&
      !db.prepare('SELECT 1 FROM suppliers WHERE supplier_id = ?').get(supplier_id)
    ) {
      fail(404, 'RESOURCE_NOT_FOUND', 'Supplier not found.');
    }

    const result = db.prepare(`
      INSERT INTO purchases
      (product_id, supplier_id, quantity, purchase_price, total_cost, notes, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      product_id,
      supplier_id,
      quantity,
      purchase_price,
      total_cost,
      notes,
      timestamp
    );

    const newStock = product.stock_quantity + quantity;

    const newAverageCost = newStock > 0
      ? (
          (product.stock_quantity * product.purchase_price) +
          (quantity * purchase_price)
        ) / newStock
      : purchase_price;

    db.prepare(`
      UPDATE products
      SET stock_quantity = ?,
          purchase_price = ?
      WHERE product_id = ?
    `).run(
      newStock,
      Math.round((newAverageCost + Number.EPSILON) * 100) / 100,
      product_id
    );

    return db.prepare(
      `SELECT ${columns} FROM purchases WHERE purchase_id = ?`
    ).get(Number(result.lastInsertRowid));
  });

  res.status(201).json({
    success: true,
    data: row
  });
});

module.exports = router;
