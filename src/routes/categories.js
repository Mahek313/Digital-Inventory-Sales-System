const express = require('express');
const { db } = require('../db');
const { fail } = require('../errors');
const { bodyObject, rejectUnknown, text, idParam } = require('../validation');

const router = express.Router();
function categoryName(body, partial = false) {
  bodyObject(body);
  rejectUnknown(body, ['category_name']);
  if (partial && !('category_name' in body)) return undefined;
  return text(body.category_name, 'category_name', { required: !partial, max: 100 });
}

router.get('/', (_req, res) => res.json({ success: true, data: db.prepare('SELECT category_id, category_name FROM categories ORDER BY category_id').all() }));
router.post('/', (req, res) => {
  const name = categoryName(req.body);
  const result = db.prepare('INSERT INTO categories (category_name) VALUES (?)').run(name);
  res.status(201).json({ success: true, data: db.prepare('SELECT category_id, category_name FROM categories WHERE category_id = ?').get(Number(result.lastInsertRowid)) });
});
router.put('/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (!db.prepare('SELECT 1 FROM categories WHERE category_id = ?').get(id)) fail(404, 'RESOURCE_NOT_FOUND', 'Category not found.');
  const name = categoryName(req.body, true);
  if (name === undefined) fail(400, 'VALIDATION_ERROR', 'Provide category_name to update.');
  db.prepare('UPDATE categories SET category_name = ? WHERE category_id = ?').run(name, id);
  res.json({ success: true, data: db.prepare('SELECT category_id, category_name FROM categories WHERE category_id = ?').get(id) });
});
router.delete('/:id', (req, res) => {
  const id = idParam(req.params.id);
  if (!db.prepare('SELECT 1 FROM categories WHERE category_id = ?').get(id)) fail(404, 'RESOURCE_NOT_FOUND', 'Category not found.');
  if (db.prepare('SELECT 1 FROM products WHERE category_id = ? LIMIT 1').get(id)) fail(409, 'CATEGORY_IN_USE', 'Category is assigned to one or more products.');
  db.prepare('DELETE FROM categories WHERE category_id = ?').run(id);
  res.json({ success: true, data: { category_id: id, deleted: true } });
});
module.exports = router;
