const express = require('express');
const { db } = require('../db');
const router = express.Router();

router.get('/', (_req, res) => {
  const counts = db.prepare(`SELECT
    (SELECT COUNT(*) FROM products) AS total_products,
    (SELECT COUNT(*) FROM categories) AS total_categories,
    (SELECT COUNT(*) FROM suppliers) AS total_suppliers,
    (SELECT COALESCE(SUM(total_amount), 0) FROM sales) AS total_sales_amount,
    (SELECT COALESCE(SUM(total_cost), 0) FROM purchases) AS total_purchase_amount,
    (SELECT COALESCE(SUM(quantity), 0) FROM sales) AS total_sales_quantity,
    (SELECT COUNT(*) FROM products WHERE stock_quantity <= COALESCE(threshold, 5)) AS low_stock_product_count,
    (SELECT COALESCE(SUM(stock_quantity), 0) FROM products) AS total_stock_units,
    (SELECT COALESCE(SUM(stock_quantity * purchase_price), 0) FROM products) AS stock_cost_value,
    (SELECT COALESCE(SUM(stock_quantity * selling_price), 0) FROM products) AS stock_retail_value`).get();
  const low_stock_products = db.prepare('SELECT product_id, product_name, stock_quantity, threshold, reorder_quantity FROM products WHERE stock_quantity <= COALESCE(threshold, 5) ORDER BY stock_quantity, product_name').all();
  res.json({ success: true, data: { ...counts, low_stock_products, stock_summary: {
    total_stock_units: counts.total_stock_units,
    stock_cost_value: counts.stock_cost_value,
    stock_retail_value: counts.stock_retail_value,
  } } });
});

module.exports = router;
