const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync, backup } = require('node:sqlite');
const root = path.resolve(__dirname, '..');
require('dotenv').config({ path: path.join(root, '.env'), quiet: true });
const source = path.resolve(root, process.argv[2] || process.env.DB_PATH || './inventory.db');
const destination = path.resolve(root, process.env.STOCKWISE_DEV_DATABASE || './data/stockwise-dev.sqlite');
async function prepare() {
  if (source.toLowerCase() === destination.toLowerCase()) throw new Error('Development copy must differ from the source database.');
  if (!fs.existsSync(destination)) {
    if (!fs.existsSync(source)) throw new Error('Source database not found: ' + source);
    fs.mkdirSync(path.dirname(destination), { recursive: true });
    const sourceDb = new DatabaseSync(source, { readOnly: true });
    try {
      const handle = fs.openSync(destination, 'wx');
      fs.closeSync(handle);
      await backup(sourceDb, destination);
    } finally { sourceDb.close(); }
  }
  console.log(destination);
}
prepare().catch(error => { console.error(error.message); process.exitCode = 1; });
