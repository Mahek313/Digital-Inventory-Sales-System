const express = require('express');
const { db } = require('../db');
const { fail } = require('../errors');
const { bodyObject, rejectUnknown, text, idParam } = require('../validation');

const router = express.Router();
const fields = ['supplier_name', 'phone', 'email', 'address'];
function supplierValues(body, partial = false) {
  bodyObject(body);
  rejectUnknown(body, fields);
  const values = {};
  if (!partial || 'supplier_name' in body) values.supplier_name = text(body.supplier_name, 'supplier_name', { required: !partial, max: 200 });
  for (const field of ['phone', 'email', 'address']) {
    if (!partial || field in body) {
      const value = body[field] ?? null;
      if (value !== null && (typeof value !== 'string' || value.length > 500)) fail(400, 'VALIDATION_ERROR', `${field} must be a string of at most 500 characters or null.`);
      values[field] = value;
    }
  }
  if (values.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(values.email)) fail(400, 'VALIDATION_ERROR', 'email must be a valid email address.');
  return values;
}

router.get('/', (_req, res) => res.json({ success: true, data: db.prepare('SELECT supplier_id, supplier_name, phone, email, address FROM suppliers ORDER BY supplier_id').all() }));
router.post('/', (req, res) => {
  const values = supplierValues(req.body);
  const result = db.prepare('INSERT INTO suppliers (supplier_name, phone, email, address) VALUES (?, ?, ?, ?)').run(values.supplier_name, values.phone, values.email, values.address);
  res.status(201).json({ success: true, data: db.prepare('SELECT supplier_id, supplier_name, phone, email, address FROM suppliers WHERE supplier_id = ?').get(Number(result.lastInsertRowid)) });
});
router.put('/:id', (req, res) => {
  const id = idParam(req.params.id);
  const current = db.prepare('SELECT supplier_id, supplier_name, phone, email, address FROM suppliers WHERE supplier_id = ?').get(id);
  if (!current) fail(404, 'RESOURCE_NOT_FOUND', 'Supplier not found.');
  const patch = supplierValues(req.body, true);
  if (!Object.keys(patch).length) fail(400, 'VALIDATION_ERROR', 'Provide at least one supplier field to update.');
  const keys = Object.keys(patch);
  db.prepare(`UPDATE suppliers SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE supplier_id = ?`).run(...keys.map((key) => patch[key]), id);
  res.json({ success: true, data: db.prepare('SELECT supplier_id, supplier_name, phone, email, address FROM suppliers WHERE supplier_id = ?').get(id) });
});
router.delete('/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (!db.prepare('SELECT 1 FROM suppliers WHERE supplier_id = ?').get(id)) fail(404, 'RESOURCE_NOT_FOUND', 'Supplier not found.');
  if (db.prepare('SELECT 1 FROM products WHERE supplier_id = ? LIMIT 1').get(id) || db.prepare('SELECT 1 FROM purchases WHERE supplier_id = ? LIMIT 1').get(id)) {
    fail(409, 'SUPPLIER_IN_USE', 'Supplier is referenced by one or more products or purchases.');
  }
  db.prepare('DELETE FROM suppliers WHERE supplier_id = ?').run(id);
  res.json({ success: true, data: { supplier_id: id, deleted: true } });
});
module.exports = router;
