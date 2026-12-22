const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const test = require('node:test');

const demoDirectory = fs.mkdtempSync(path.join(os.tmpdir(), 'stockwise-demo-profiles-'));
process.env.DEMO_DB_DIR = demoDirectory;
const { profiles, seedDemoProfile, getDemoDatabase, closeDemoDatabases } = require('../src/demoProfiles');

test('all isolated demo profiles seed deterministically, remain separate, and reload idempotently', t => {
  t.after(() => {
    closeDemoDatabases();
    fs.rmSync(demoDirectory, { recursive: true, force: true });
  });

  for (const profile of profiles) {
    const initial = seedDemoProfile(profile.id, 'load');
    const again = seedDemoProfile(profile.id, 'load');
    const database = getDemoDatabase(profile.id);
    const actualStock = database.prepare('SELECT product_id, stock_quantity FROM products ORDER BY product_id').all();
    const integrity = database.prepare('PRAGMA integrity_check').get().integrity_check;
    const foreignKeyViolations = database.prepare('PRAGMA foreign_key_check').all();

    assert.deepEqual(initial.counts, {
      products: 32, categories: 6, suppliers: 5, purchases: 20, sales: 40,
      low_stock_products: 5, out_of_stock_products: 2,
    });
    assert.equal(again.already_loaded, true);
    assert.equal(actualStock.length, 32);
    assert.equal(integrity, 'ok');
    assert.deepEqual(foreignKeyViolations, []);
  }

  assert.equal(new Set(profiles.map(profile => path.basename(path.join(demoDirectory, `${profile.id}.sqlite`)))).size, 4);
  seedDemoProfile('grocery', 'reset');
  assert.equal(getDemoDatabase('grocery').prepare('SELECT COUNT(*) AS count FROM products').get().count, 32);
  assert.equal(getDemoDatabase('stationery').prepare('SELECT COUNT(*) AS count FROM products').get().count, 32);
});
