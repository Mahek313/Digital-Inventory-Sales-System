const express = require('express');
const { db } = require('../db');
const { fail } = require('../errors');
const { bodyObject, rejectUnknown, text, imageUrl, number, idParam, optionalId } = require('../validation');

const router = express.Router();
const fields = ['product_name', 'purchase_price', 'selling_price', 'stock_quantity', 'category_id', 'supplier_id', 'threshold', 'reorder_quantity', 'notes', 'image_url'];
const columns = `product_id, product_name, purchase_price, selling_price, stock_quantity, category_id, supplier_id, threshold, reorder_quantity, notes, image_url`;

function productValues(body, partial = false) {
  bodyObject(body);
  rejectUnknown(body, fields);
  const result = {};
  if (!partial || 'product_name' in body) result.product_name = text(body.product_name, 'product_name', { required: !partial, max: 200 });
  if (!partial || 'purchase_price' in body) result.purchase_price = number(body.purchase_price ?? 0, 'purchase_price', { required: !partial, min: 0 });
  if (!partial || 'selling_price' in body) result.selling_price = number(body.selling_price, 'selling_price', { required: !partial, min: 0 });
  if (!partial || 'stock_quantity' in body) result.stock_quantity = number(body.stock_quantity, 'stock_quantity', { required: !partial, min: 0, integer: true });
  if (!partial || 'category_id' in body) result.category_id = optionalId(body.category_id ?? 0, 'category_id');
  if (!partial || 'supplier_id' in body) result.supplier_id = optionalId(body.supplier_id ?? 0, 'supplier_id');
  if (!partial || 'threshold' in body) result.threshold = number(body.threshold ?? 5, 'threshold', { min: 0, integer: true });
  if (!partial || 'reorder_quantity' in body) result.reorder_quantity = number(body.reorder_quantity ?? 10, 'reorder_quantity', { min: 0, integer: true });
  if (!partial || 'notes' in body) {
    const note = body.notes ?? null;
    if (note !== null && typeof note !== 'string') fail(400, 'VALIDATION_ERROR', 'notes must be a string or null.');
    result.notes = note;
  }
  if (!partial || 'image_url' in body) result.image_url = imageUrl(body.image_url);
  return result;
}

function validateReferences(values) {
  for (const [table, id, label] of [['categories', values.category_id, 'category'], ['suppliers', values.supplier_id, 'supplier']]) {
    if (id > 0 && !db.prepare(`SELECT 1 FROM ${table} WHERE ${table === 'categories' ? 'category_id' : 'supplier_id'} = ?`).get(id)) {
      fail(404, 'RESOURCE_NOT_FOUND', `${label} not found.`);
    }
  }
}

router.get('/', (_req, res) => res.json({ success: true, data: db.prepare(`SELECT ${columns} FROM products ORDER BY product_id`).all() }));

router.get('/:id', (req, res) => {
  const id = idParam(req.params.id);
  const row = db.prepare(`SELECT ${columns} FROM products WHERE product_id = ?`).get(id);
  if (!row) fail(404, 'RESOURCE_NOT_FOUND', 'Product not found.');
  res.json({ success: true, data: row });
});

router.post('/', (req, res) => {
  const values = productValues(req.body);
  validateReferences(values);
  const result = db.prepare(`INSERT INTO products (${fields.join(', ')}) VALUES (${fields.map(() => '?').join(', ')})`).run(...fields.map((field) => values[field]));
  const row = db.prepare(`SELECT ${columns} FROM products WHERE product_id = ?`).get(Number(result.lastInsertRowid));
  res.status(201).json({ success: true, data: row });
});

router.put('/:id', (req, res) => {
  const id = idParam(req.params.id);
  const current = db.prepare(`SELECT ${columns} FROM products WHERE product_id = ?`).get(id);
  if (!current) fail(404, 'RESOURCE_NOT_FOUND', 'Product not found.');
  const patch = productValues(req.body, true);
  if (!Object.keys(patch).length) fail(400, 'VALIDATION_ERROR', 'Provide at least one product field to update.');
  const values = { ...current, ...patch };
  validateReferences(values);
  const keys = Object.keys(patch);
  db.prepare(`UPDATE products SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE product_id = ?`).run(...keys.map((key) => patch[key]), id);
  res.json({ success: true, data: db.prepare(`SELECT ${columns} FROM products WHERE product_id = ?`).get(id) });
});

router.delete('/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (!db.prepare('SELECT 1 FROM products WHERE product_id = ?').get(id)) fail(404, 'RESOURCE_NOT_FOUND', 'Product not found.');
  if (db.prepare('SELECT 1 FROM sales WHERE product_id = ? LIMIT 1').get(id)) fail(409, 'PRODUCT_HAS_SALES', 'Product cannot be deleted because sales reference it.');
  try {
    db.prepare('DELETE FROM products WHERE product_id = ?').run(id);
  } catch (error) {
    if (error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') fail(409, 'PRODUCT_HAS_SALES', 'Product cannot be deleted because sales reference it.');
    throw error;
  }
  res.json({ success: true, data: { product_id: id, deleted: true } });
});

module.exports = router;
