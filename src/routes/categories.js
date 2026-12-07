
const express = require('express');
const { db } = require('../db');
const { fail } = require('../errors');
const { bodyObject, rejectUnknown, text, idParam } = require('../validation');

const router = express.Router();

function categoryValues(body, partial = false) {
  bodyObject(body);
  rejectUnknown(body, ['category_name', 'description']);

  const values = {};

  if (!partial || 'category_name' in body) {
    values.category_name = text(body.category_name, 'category_name', {
      required: !partial,
      max: 100
    });
  }

  if (!partial || 'description' in body) {
    const description = body.description ?? '';
    if (typeof description !== 'string' || description.length > 500) {
      fail(400, 'VALIDATION_ERROR', 'description must be a string of at most 500 characters.');
    }
    values.description = description.trim();
  }

  return values;
}

router.get('/', (_req, res) => {
  const categories = db.prepare(
    'SELECT category_id, category_name, description FROM categories ORDER BY category_id'
  ).all();

  res.json({ success: true, data: categories });
});

router.post('/', (req, res) => {
  const values = categoryValues(req.body);

  const result = db.prepare(
    'INSERT INTO categories (category_name, description) VALUES (?, ?)'
  ).run(values.category_name, values.description);

  const category = db.prepare(
    'SELECT category_id, category_name, description FROM categories WHERE category_id = ?'
  ).get(Number(result.lastInsertRowid));

  res.status(201).json({ success: true, data: category });
});

router.put('/:id', (req, res) => {
  const id = idParam(req.params.id);

  if (!db.prepare('SELECT 1 FROM categories WHERE category_id = ?').get(id)) {
    fail(404, 'RESOURCE_NOT_FOUND', 'Category not found.');
  }

  const patch = categoryValues(req.body, true);

  if (!Object.keys(patch).length) {
    fail(400, 'VALIDATION_ERROR', 'Provide category_name or description to update.');
  }

  const keys = Object.keys(patch);

  db.prepare(
    `UPDATE categories SET ${keys.map(key => `${key} = ?`).join(', ')} WHERE category_id = ?`
  ).run(...keys.map(key => patch[key]), id);

  const category = db.prepare(
    'SELECT category_id, category_name, description FROM categories WHERE category_id = ?'
  ).get(id);

  res.json({ success: true, data: category });
});

router.delete('/:id', (req, res) => {
  const id = idParam(req.params.id);

  if (!db.prepare('SELECT 1 FROM categories WHERE category_id = ?').get(id)) {
    fail(404, 'RESOURCE_NOT_FOUND', 'Category not found.');
  }

  db.prepare('DELETE FROM categories WHERE category_id = ?').run(id);

  res.json({ success: true, data: { category_id: id, deleted: true } });
});

module.exports = router;
