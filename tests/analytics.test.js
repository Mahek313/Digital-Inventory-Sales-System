const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');
const { EventEmitter } = require('node:events');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const projectRoot = path.resolve(__dirname, '..');
const configured = process.env.DB_PATH || './inventory.db';
const originalDatabase = path.isAbsolute(configured) ? configured : path.resolve(projectRoot, configured);
const scratchDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'stockwise-analytics-'));
const scratchDatabase = path.join(scratchDirectory, 'analytics-test.db');
const { DatabaseSync } = require('node:sqlite');
const original = new DatabaseSync(originalDatabase, { readOnly: true });
original.exec('PRAGMA query_only = ON');
const originalCounts = Object.fromEntries(['products', 'sales', 'purchases'].map(table => [table, original.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count]));
const originalSales = original.prepare('SELECT sale_id, product_id, item_name, quantity, price_per_unit, total_amount FROM sales ORDER BY sale_id').all();
const originalPurchases = original.prepare('SELECT purchase_id, product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes FROM purchases ORDER BY purchase_id').all();
original.close();
fs.copyFileSync(originalDatabase, scratchDatabase);
process.env.DB_PATH = scratchDatabase;

const { db } = require('../src/db');
const productRouter = require('../src/routes/products');
const salesRouter = require('../src/routes/sales');
const purchasesRouter = require('../src/routes/purchases');
const reportsRouter = require('../src/routes/reports');
const dashboardRouter = require('../src/routes/dashboard');
const notificationsRouter = require('../src/routes/notifications');
const categoriesRouter = require('../src/routes/categories');
const suppliersRouter = require('../src/routes/suppliers');

function invoke(router, method, routePath, request = {}) {
  const layer = router.stack.find(item => item.route?.path === routePath && item.route.methods[method.toLowerCase()]);
  assert.ok(layer, `${method} ${routePath} route exists`);
  const response = {
    statusCode: 200,
    body: undefined,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  try {
    layer.route.stack[0].handle({ params: {}, query: {}, body: {}, ...request }, response, error => { if (error) throw error; });
  } catch (error) {
    return { statusCode: error.status || 500, error };
  }
  return response;
}

function openNotificationStream() {
  const layer = notificationsRouter.stack.find(item => item.route?.path === '/stream' && item.route.methods.get);
  assert.ok(layer, 'GET /stream route exists');
  const request = new EventEmitter();
  const chunks = [];
  const response = { set() {}, flushHeaders() {}, write(chunk) { chunks.push(chunk); } };
  layer.route.stack[0].handle(request, response, error => { if (error) throw error; });
  return { chunks, close: () => request.emit('close') };
}

function productBody(overrides = {}) {
  return {
    product_name: 'Analytics Test Lamp',
    purchase_price: 20,
    selling_price: 40,
    stock_quantity: 10,
    category_id: 0,
    supplier_id: 0,
    threshold: 2,
    reorder_quantity: 5,
    notes: null,
    image_url: null,
    ...overrides,
  };
}

test('additive migrations preserve original rows and leave legacy sales dates unknown', () => {
  const columns = table => db.prepare(`PRAGMA table_info(${table})`).all().map(column => column.name);
  assert.ok(columns('products').includes('image_url'));
  assert.ok(columns('sales').includes('timestamp'));
  assert.ok(columns('purchases').includes('timestamp'));
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM products').get().count, originalCounts.products);
  assert.deepEqual(db.prepare('SELECT sale_id, product_id, item_name, quantity, price_per_unit, total_amount FROM sales ORDER BY sale_id').all(), originalSales);
  assert.deepEqual(db.prepare('SELECT purchase_id, product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes FROM purchases ORDER BY purchase_id').all(), originalPurchases);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM products WHERE image_url IS NOT NULL').get().count, 0);
  assert.equal(db.prepare('SELECT COUNT(*) AS count FROM sales WHERE timestamp IS NULL').get().count, originalCounts.sales);
  const products = invoke(productRouter, 'get', '/').body.data;
  assert.equal(products.length, originalCounts.products);
  assert.ok(products.every(product => product.image_url === null));
});

test('product image URLs can be added, edited, cleared, and invalid links are rejected', () => {
  const created = invoke(productRouter, 'post', '/', { body: productBody({ image_url: 'https://images.example.test/lamp.jpg' }) });
  assert.equal(created.statusCode, 201);
  const productId = created.body.data.product_id;
  assert.equal(created.body.data.image_url, 'https://images.example.test/lamp.jpg');
  assert.equal(invoke(productRouter, 'put', '/:id', { params: { id: String(productId) }, body: { image_url: 'https://cdn.example.test/updated.png' } }).body.data.image_url, 'https://cdn.example.test/updated.png');
  assert.equal(invoke(productRouter, 'put', '/:id', { params: { id: String(productId) }, body: { image_url: '' } }).body.data.image_url, null);
  assert.equal(invoke(productRouter, 'post', '/', { body: productBody({ image_url: 'javascript:alert(1)' }) }).statusCode, 400);
  assert.equal(invoke(productRouter, 'post', '/', { body: productBody({ image_url: 'not a URL' }) }).statusCode, 400);
});

test('new sales and purchases get ISO timestamps while existing average-cost math stays intact', () => {
  const created = invoke(productRouter, 'post', '/', { body: productBody() }).body.data;
  const before = db.prepare('SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?').get(created.product_id);
  const sale = invoke(salesRouter, 'post', '/', { body: { product_id: created.product_id, item_name: created.product_name, quantity: 1, price_per_unit: 40 } });
  assert.equal(sale.statusCode, 201);
  assert.equal(new Date(sale.body.data.timestamp).toISOString(), sale.body.data.timestamp);
  assert.equal(db.prepare('SELECT stock_quantity FROM products WHERE product_id = ?').get(created.product_id).stock_quantity, before.stock_quantity - 1);

  const purchase = invoke(purchasesRouter, 'post', '/', { body: { product_id: created.product_id, quantity: 2, purchase_price: 50 } });
  assert.equal(purchase.statusCode, 201);
  assert.equal(new Date(purchase.body.data.timestamp).toISOString(), purchase.body.data.timestamp);
  const after = db.prepare('SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?').get(created.product_id);
  assert.equal(after.stock_quantity, 11);
  assert.equal(after.purchase_price, 25.45);
  assert.equal(db.prepare('SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?').get(created.product_id).stock_quantity, after.stock_quantity);
});

test('sales and purchase date filters include both boundary dates and reject invalid ranges', () => {
  const product = invoke(productRouter, 'post', '/', { body: productBody({ product_name: 'Boundary Widget' }) }).body.data;
  const insertSale = db.prepare('INSERT INTO sales (product_id, item_name, quantity, price_per_unit, total_amount, timestamp) VALUES (?, ?, ?, ?, ?, ?)');
  insertSale.run(product.product_id, product.product_name, 2, 5, 10, '2020-01-15T00:00:00.000Z');
  insertSale.run(product.product_id, product.product_name, 3, 5, 15, '2020-01-15T23:59:59.999Z');
  insertSale.run(product.product_id, product.product_name, 9, 5, 45, '2020-01-16T00:00:00.000Z');
  db.prepare('INSERT INTO purchases (product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes) VALUES (?, 0, 2, 8, 16, ?, NULL)').run(product.product_id, '2020-01-15T23:59:59.999Z');
  db.prepare('INSERT INTO purchases (product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes) VALUES (?, 0, 1, 8, 8, ?, NULL)').run(product.product_id, '2019-03-05 08:15:30');
  db.prepare('INSERT INTO purchases (product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes) VALUES (?, 0, 7, 8, 56, ?, NULL)').run(product.product_id, '2020-01-16T00:00:00.000Z');

  const filteredSales = invoke(salesRouter, 'get', '/', { query: { from: '2020-01-15', to: '2020-01-15' } });
  assert.equal(filteredSales.body.data.length, 2);
  assert.ok(filteredSales.body.data.every(row => row.timestamp.startsWith('2020-01-15')));
  const filteredPurchases = invoke(purchasesRouter, 'get', '/', { query: { from: '2020-01-15', to: '2020-01-15' } });
  assert.equal(filteredPurchases.body.data.length, 1);
  assert.equal(invoke(purchasesRouter, 'get', '/', { query: { from: '2019-03-05', to: '2019-03-05' } }).body.data[0].timestamp, '2019-03-05 08:15:30');
  assert.equal(invoke(salesRouter, 'get', '/', { query: { from: '2020-02-01', to: '2020-01-01' } }).statusCode, 400);
});

test('reports provide read-only daily, weekly, monthly, product, and comparison analytics', () => {
  const product = invoke(productRouter, 'post', '/', { body: productBody({ product_name: 'Ranked Widget' }) }).body.data;
  const insertSale = db.prepare('INSERT INTO sales (product_id, item_name, quantity, price_per_unit, total_amount, timestamp) VALUES (?, ?, ?, ?, ?, ?)');
  insertSale.run(product.product_id, product.product_name, 2, 5, 10, '2020-02-10T00:00:00.000Z');
  insertSale.run(product.product_id, product.product_name, 3, 5, 15, '2020-02-10T23:59:59.999Z');
  db.prepare('INSERT INTO purchases (product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes) VALUES (?, 0, 4, 8, 32, ?, NULL)').run(product.product_id, '2020-02-10T12:00:00.000Z');

  const before = db.prepare('SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?').get(product.product_id);
  const response = invoke(reportsRouter, 'get', '/', { query: { from: '2020-02-10', to: '2020-02-10' } });
  assert.equal(response.statusCode, 200);
  const { data } = response.body;
  assert.equal(data.sales_summary.transaction_count, 2);
  assert.equal(data.sales_summary.total_amount, 25);
  assert.equal(data.purchase_summary.transaction_count, 1);
  assert.equal(data.purchase_summary.total_cost, 32);
  assert.equal(data.time_series.daily[0].period, '2020-02-10');
  assert.equal(data.time_series.daily[0].sales_revenue, 25);
  assert.equal(data.time_series.daily[0].purchase_expenditure, 32);
  assert.ok(data.time_series.weekly.length);
  assert.ok(data.time_series.monthly.length);
  assert.equal(data.top_selling_products[0].product_id, product.product_id);
  assert.equal(data.top_selling_products[0].quantity_sold, 5);
  assert.equal(data.frequently_purchased_products[0].purchase_transactions, 1);
  assert.equal(data.unknown_timestamp_sales_count, originalCounts.sales);
  const fixtureWeek = db.prepare("SELECT strftime('%Y-W%W', date('2020-02-10')) AS period").get().period;
  assert.equal(data.time_series.weekly.find(row => row.period === fixtureWeek).sales_revenue, 25);
  assert.equal(data.time_series.monthly.find(row => row.period === '2020-02').purchase_expenditure, 32);
  assert.deepEqual(db.prepare('SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?').get(product.product_id), before);
  const allTime = invoke(reportsRouter, 'get', '/').body.data;
  assert.equal(allTime.sales_summary.transaction_count, db.prepare('SELECT COUNT(*) AS count FROM sales').get().count);
  assert.equal(allTime.sales_summary.total_amount, db.prepare('SELECT SUM(total_amount) AS amount FROM sales').get().amount);
  assert.equal(allTime.purchase_summary.total_cost, db.prepare('SELECT SUM(total_cost) AS amount FROM purchases').get().amount);
  assert.equal(invoke(dashboardRouter, 'get', '/').body.success, true);
  assert.equal(invoke(notificationsRouter, 'get', '/').body.success, true);
  const stream = openNotificationStream();
  assert.ok(stream.chunks.join('').includes('event: notifications'));
  assert.ok(stream.chunks.join('').includes('low_stock_product_count'));
  stream.close();
  assert.equal(invoke(categoriesRouter, 'get', '/').body.success, true);
  assert.equal(invoke(suppliersRouter, 'get', '/').body.success, true);
});

test.after(() => {
  db.close();
  fs.rmSync(scratchDirectory, { recursive: true, force: true });
});
