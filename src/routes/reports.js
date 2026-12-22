const express = require('express');
const { db } = require('../db');
const { dateFilter } = require('../validation');

const router = express.Router();

function datedWhere(alias, { from, to }) {
  const clauses = [`${alias}.timestamp IS NOT NULL`];
  const params = [];
  if (from) { clauses.push(`date(${alias}.timestamp) >= ?`); params.push(from); }
  if (to) { clauses.push(`date(${alias}.timestamp) <= ?`); params.push(to); }
  return { sql: clauses.join(' AND '), params };
}

function allRowsWhere(alias, { from, to }) {
  if (!from && !to) return { sql: '', params: [] };
  const { sql, params } = datedWhere(alias, { from, to });
  return { sql: `WHERE ${sql}`, params };
}

function timeSeries(periodExpression, filters) {
  const salesWhere = datedWhere('s', filters);
  const purchasesWhere = datedWhere('b', filters);
  const sales = db.prepare(`SELECT ${periodExpression.replaceAll('$timestamp', 's.timestamp')} AS period,
    COUNT(*) AS transaction_count, COALESCE(SUM(s.quantity), 0) AS quantity,
    COALESCE(SUM(s.total_amount), 0) AS amount
    FROM sales s WHERE ${salesWhere.sql}
    GROUP BY period ORDER BY period`).all(...salesWhere.params);
  const purchases = db.prepare(`SELECT ${periodExpression.replaceAll('$timestamp', 'b.timestamp')} AS period,
    COUNT(*) AS transaction_count, COALESCE(SUM(b.quantity), 0) AS quantity,
    COALESCE(SUM(b.total_cost), 0) AS amount
    FROM purchases b WHERE ${purchasesWhere.sql}
    GROUP BY period ORDER BY period`).all(...purchasesWhere.params);

  const rows = new Map();
  for (const row of sales) rows.set(row.period, { period: row.period, sales_revenue: row.amount, sales_transactions: row.transaction_count, sales_quantity: row.quantity, purchase_expenditure: 0, purchase_transactions: 0, purchase_quantity: 0 });
  for (const row of purchases) {
    const existing = rows.get(row.period) || { period: row.period, sales_revenue: 0, sales_transactions: 0, sales_quantity: 0, purchase_expenditure: 0, purchase_transactions: 0, purchase_quantity: 0 };
    existing.purchase_expenditure = row.amount;
    existing.purchase_transactions = row.transaction_count;
    existing.purchase_quantity = row.quantity;
    rows.set(row.period, existing);
  }
  return [...rows.values()].sort((a, b) => a.period.localeCompare(b.period));
}

router.get('/', (req, res) => {
  const filters = dateFilter(req.query);
  const salesWhere = allRowsWhere('s', filters);
  const purchaseWhere = allRowsWhere('b', filters);

  const sales_summary = db.prepare(`SELECT COUNT(*) AS transaction_count,
    COALESCE(SUM(s.quantity), 0) AS quantity,
    COALESCE(SUM(s.total_amount), 0) AS total_amount
    FROM sales s ${salesWhere.sql}`).get(...salesWhere.params);
  const purchase_summary = db.prepare(`SELECT COUNT(*) AS transaction_count,
    COALESCE(SUM(b.quantity), 0) AS quantity,
    COALESCE(SUM(b.total_cost), 0) AS total_cost
    FROM purchases b ${purchaseWhere.sql}`).get(...purchaseWhere.params);

  const salesJoin = ['s.product_id = p.product_id'];
  const purchaseJoin = ['b.product_id = p.product_id'];
  const salesJoinParams = [];
  const purchaseJoinParams = [];
  if (filters.from || filters.to) {
    const salesDate = datedWhere('s', filters);
    const purchaseDate = datedWhere('b', filters);
    salesJoin.push(salesDate.sql);
    purchaseJoin.push(purchaseDate.sql);
    salesJoinParams.push(...salesDate.params);
    purchaseJoinParams.push(...purchaseDate.params);
  }

  const product_sales_summary = db.prepare(`SELECT p.product_id, p.product_name,
    COALESCE(SUM(s.quantity), 0) AS quantity_sold,
    COALESCE(SUM(s.total_amount), 0) AS sales_amount,
    COUNT(s.sale_id) AS sales_transactions
    FROM products p LEFT JOIN sales s ON ${salesJoin.join(' AND ')}
    GROUP BY p.product_id, p.product_name
    ORDER BY quantity_sold DESC, p.product_name`).all(...salesJoinParams);
  const product_purchase_summary = db.prepare(`SELECT p.product_id, p.product_name,
    COALESCE(SUM(b.quantity), 0) AS quantity_purchased,
    COALESCE(SUM(b.total_cost), 0) AS purchase_amount,
    COUNT(b.purchase_id) AS purchase_transactions
    FROM products p LEFT JOIN purchases b ON ${purchaseJoin.join(' AND ')}
    GROUP BY p.product_id, p.product_name
    ORDER BY purchase_transactions DESC, quantity_purchased DESC, p.product_name`).all(...purchaseJoinParams);

  const stock_summary = db.prepare(`SELECT COUNT(*) AS product_count,
    COALESCE(SUM(stock_quantity), 0) AS total_stock_units,
    COALESCE(SUM(stock_quantity * purchase_price), 0) AS stock_cost_value,
    COALESCE(SUM(stock_quantity * selling_price), 0) AS stock_retail_value
    FROM products`).get();
  const low_stock_products = db.prepare(`SELECT product_id, product_name, stock_quantity, threshold, reorder_quantity
    FROM products WHERE stock_quantity <= COALESCE(threshold, 5)
    ORDER BY stock_quantity, product_name`).all();
  const unknown_timestamp_sales_count = db.prepare('SELECT COUNT(*) AS count FROM sales WHERE timestamp IS NULL').get().count;
  const unknown_timestamp_purchases_count = db.prepare('SELECT COUNT(*) AS count FROM purchases WHERE timestamp IS NULL').get().count;

  res.json({ success: true, data: {
    date_filter: { from: filters.from || null, to: filters.to || null, applies_to: 'sales and purchases', undated_records_excluded: Boolean(filters.from || filters.to) },
    sales_summary,
    purchase_summary,
    product_sales_summary,
    product_purchase_summary,
    top_selling_products: product_sales_summary.filter((product) => product.quantity_sold > 0).slice(0, 10),
    frequently_purchased_products: product_purchase_summary.filter((product) => product.purchase_transactions > 0).slice(0, 10),
    time_series: {
      daily: timeSeries("date($timestamp)", filters),
      weekly: timeSeries("strftime('%Y-W%W', date($timestamp))", filters),
      monthly: timeSeries("strftime('%Y-%m', date($timestamp))", filters),
    },
    unknown_timestamp_sales_count,
    unknown_timestamp_purchases_count,
    stock_summary,
    low_stock_summary: { product_count: low_stock_products.length, products: low_stock_products },
  } });
});

module.exports = router;
