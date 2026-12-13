const express = require('express');
const { db } = require('../db');

const router = express.Router();
const clients = new Set();
let pollTimer;
let heartbeatTimer;
let lastSnapshot;

function getSnapshot() {
  const dashboard = db.prepare(`SELECT
    (SELECT COUNT(*) FROM products) AS total_products,
    (SELECT COALESCE(SUM(total_amount), 0) FROM sales) AS total_sales_amount,
    (SELECT COALESCE(SUM(total_cost), 0) FROM purchases) AS total_purchase_amount,
    (SELECT COUNT(*) FROM products WHERE stock_quantity <= COALESCE(threshold, 5)) AS low_stock_product_count
  `).get();
  const items = db.prepare(`SELECT product_id, product_name, stock_quantity, COALESCE(threshold, 5) AS threshold
    FROM products
    WHERE stock_quantity <= COALESCE(threshold, 5)
    ORDER BY stock_quantity, product_name`).all();

  return { ...dashboard, items };
}

function publish(snapshot) {
  const payload = `event: notifications\ndata: ${JSON.stringify(snapshot)}\n\n`;
  for (const response of clients) response.write(payload);
}

function stopTimersIfIdle() {
  if (clients.size) return;
  clearInterval(pollTimer);
  clearInterval(heartbeatTimer);
  pollTimer = undefined;
  heartbeatTimer = undefined;
  lastSnapshot = undefined;
}

router.get('/', (_req, res) => {
  res.json({ success: true, data: getSnapshot() });
});

router.get('/stream', (req, res) => {
  res.set({
    'Content-Type': 'text/event-stream',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.flushHeaders();
  res.write('retry: 2000\n\n');

  clients.add(res);
  const initial = getSnapshot();
  if (lastSnapshot === undefined) lastSnapshot = JSON.stringify(initial);
  res.write(`event: notifications\ndata: ${JSON.stringify(initial)}\n\n`);

  if (!pollTimer) {
    pollTimer = setInterval(() => {
      try {
        const snapshot = getSnapshot();
        const signature = JSON.stringify(snapshot);
        if (signature !== lastSnapshot) {
          lastSnapshot = signature;
          publish(snapshot);
        }
      } catch (error) {
        console.error('Notification stream polling failed:', error);
      }
    }, 1200);
    pollTimer.unref?.();

    heartbeatTimer = setInterval(() => {
      for (const client of clients) client.write(': keep-alive\n\n');
    }, 20000);
    heartbeatTimer.unref?.();
  }

  req.on('close', () => {
    clients.delete(res);
    stopTimersIfIdle();
  });
});

module.exports = router;
