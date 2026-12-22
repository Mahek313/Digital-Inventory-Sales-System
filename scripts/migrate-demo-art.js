const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { profiles } = require('../src/demoProfiles');
const root = path.resolve(process.env.DEMO_DB_DIR || path.join(__dirname, '../data/demo-profiles'));
const apply = process.argv.includes('--apply');

for (const profile of profiles) {
  const file = path.join(root, profile.id + '.sqlite');
  if (!fs.existsSync(file)) {
    console.log(profile.id + ': database absent');
    continue;
  }
  const database = new DatabaseSync(file, { readOnly: !apply });
  try {
    const manifest = database.prepare('SELECT profile_id FROM demo_metadata WHERE profile_id = ?').get(profile.id);
    if (!manifest) throw new Error('Missing demo manifest for ' + profile.id);
    const rows = database.prepare("SELECT product_id, product_name FROM products WHERE image_url IS NULL OR trim(image_url) = ''").all();
    const names = profile.groups.flat();
    const matches = rows.filter(row => names[row.product_id - 1] === row.product_name);
    if (apply) {
      database.exec('BEGIN IMMEDIATE');
      try {
        const update = database.prepare("UPDATE products SET image_url = ? WHERE product_id = ? AND product_name = ? AND (image_url IS NULL OR trim(image_url) = '')");
        for (const row of matches) update.run('/assets/products/' + profile.id + '/' + String(row.product_id).padStart(2, '0') + '.svg', row.product_id, row.product_name);
        database.exec('COMMIT');
      } catch (error) {
        database.exec('ROLLBACK');
        throw error;
      }
    }
    console.log(profile.id + ': ' + matches.length + (apply ? ' updated' : ' eligible') + ', ' + (rows.length - matches.length) + ' unmatched empty URLs');
  } finally {
    database.close();
  }
}
