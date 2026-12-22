const express = require('express');
const { db, withDatabase } = require('../db');

const router = express.Router();
const channels = new Map();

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

  const database = req.businessDatabase;
  const channelKey = database || 'existing';
  let channel = channels.get(channelKey);
  if (!channel) {
    channel = { clients: new Set(), lastSnapshot: undefined, pollTimer: undefined, heartbeatTimer: undefined };
    channels.set(channelKey, channel);
  }
  channel.clients.add(res);
  const readSnapshot = () => database ? withDatabase(database, getSnapshot) : getSnapshot();
  const initial = readSnapshot();
  if (channel.lastSnapshot === undefined) channel.lastSnapshot = JSON.stringify(initial);
  res.write(`event: notifications\ndata: ${JSON.stringify(initial)}\n\n`);

  if (!channel.pollTimer) {
    channel.pollTimer = setInterval(() => {
      try {
        const snapshot = readSnapshot();
        const signature = JSON.stringify(snapshot);
        if (signature !== channel.lastSnapshot) {
          channel.lastSnapshot = signature;
          const payload = `event: notifications\ndata: ${JSON.stringify(snapshot)}\n\n`;
          for (const client of channel.clients) client.write(payload);
        }
      } catch (error) {
        console.error('Notification stream polling failed:', error);
      }
    }, 1200);
    channel.pollTimer.unref?.();

    channel.heartbeatTimer = setInterval(() => {
      for (const client of channel.clients) client.write(': keep-alive\n\n');
    }, 20000);
    channel.heartbeatTimer.unref?.();
  }

  req.on('close', () => {
    channel.clients.delete(res);
    if (!channel.clients.size) {
      clearInterval(channel.pollTimer);
      clearInterval(channel.heartbeatTimer);
      channels.delete(channelKey);
    }
  });
});

module.exports = router;
