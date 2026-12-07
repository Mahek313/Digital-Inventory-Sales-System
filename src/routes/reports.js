const express = require('express');
const { db } = require('../db');
const { dateFilter } = require('../validation');
const router = express.Router();

router.get('/', (req, res) => {
  const { from, to } = dateFilter(req.query);
  const clauses = [];
  const params = [];
  if (from) { clauses.push('timestamp >= ?'); params.push(`${from} 00:00:00`); }
  if (to) { clauses.push("timestamp < datetime(?, '+1 day')"); params.push(`${to} 00:00:00`); }
  const purchaseWhere = clauses.length ? `WHERE ${clauses.join(' AND ')}` : '';
  const sales_summary = db.prepare('SELECT COUNT(*) AS transaction_count, COALESCE(SUM(quantity), 0) AS quantity, COALESCE(SUM(total_amount), 0) AS total_amount FROM sales').get();
  const purchase_summary = db.prepare(`SELECT COUNT(*) AS transaction_count, COALESCE(SUM(quantity), 0) AS quantity, COALESCE(SUM(total_cost), 0) AS total_cost FROM purchases ${purchaseWhere}`).get(...params);
  const product_sales_summary = db.prepare(`SELECT p.product_id, p.product_name, COALESCE(SUM(s.quantity), 0) AS quantity_sold, COALESCE(SUM(s.total_amount), 0) AS sales_amount FROM products p LEFT JOIN sales s ON s.product_id = p.product_id GROUP BY p.product_id, p.product_name ORDER BY p.product_id`).all();
  const product_purchase_summary = db.prepare(`SELECT p.product_id, p.product_name, COALESCE(SUM(b.quantity), 0) AS quantity_purchased, COALESCE(SUM(b.total_cost), 0) AS purchase_amount FROM products p LEFT JOIN purchases b ON b.product_id = p.product_id ${purchaseWhere ? `AND ${clauses.join(' AND ')}` : ''} GROUP BY p.product_id, p.product_name ORDER BY p.product_id`).all(...params);
  const stock_summary = db.prepare(`SELECT COUNT(*) AS product_count, COALESCE(SUM(stock_quantity), 0) AS total_stock_units, COALESCE(SUM(stock_quantity * purchase_price), 0) AS stock_cost_value, COALESCE(SUM(stock_quantity * selling_price), 0) AS stock_retail_value FROM products`).get();
  const low_stock_products = db.prepare('SELECT product_id, product_name, stock_quantity, threshold, reorder_quantity FROM products WHERE stock_quantity <= COALESCE(threshold, 5) ORDER BY stock_quantity, product_name').all();
  res.json({ success: true, data: {
    date_filter: { from: from || null, to: to || null, applies_to: 'purchases only' },
    sales_summary: { ...sales_summary, period: 'all_time', date_filter_supported: false },
    purchase_summary,
    product_sales_summary,
    product_purchase_summary,
    stock_summary,
    low_stock_summary: { product_count: low_stock_products.length, products: low_stock_products },
  } });
});

module.exports = router;
