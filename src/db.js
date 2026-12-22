
const path = require('node:path');
const fs = require('node:fs');
const { AsyncLocalStorage } = require('node:async_hooks');
const { DatabaseSync } = require('node:sqlite');

const databaseContext = new AsyncLocalStorage();

const projectRoot = path.resolve(__dirname, '..');
const configuredPath = process.env.DB_PATH || './inventory.db';
const databasePath = path.isAbsolute(configuredPath)
  ? configuredPath
  : path.resolve(projectRoot, configuredPath);

if (!fs.existsSync(databasePath)) {
  throw new Error(`Configured SQLite database does not exist: ${databasePath}`);
}

const mainDb = new DatabaseSync(databasePath);
mainDb.exec('PRAGMA foreign_keys = ON');
mainDb.exec('PRAGMA busy_timeout = 5000');

const requiredTables = ['products', 'categories', 'suppliers', 'purchases', 'sales'];
const existingTables = new Set(
  mainDb.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name)
);

const missingTables = requiredTables.filter((name) => !existingTables.has(name));

if (missingTables.length) {
  mainDb.close();
  throw new Error(`Configured SQLite database is missing required tables: ${missingTables.join(', ')}`);
}

// Apply additive migrations together so existing rows stay intact and any
// partial migration is rolled back if the database rejects a change.
const migrations = [
  ['categories', 'description', "TEXT NOT NULL DEFAULT ''"],
  ['products', 'image_url', 'TEXT'],
  ['sales', 'timestamp', 'TEXT'],
  ['purchases', 'timestamp', 'TEXT'],
];

mainDb.exec('BEGIN IMMEDIATE');
try {
  for (const [table, column, definition] of migrations) {
    const columns = mainDb.prepare(`PRAGMA table_info(${table})`).all();
    if (!columns.some((item) => item.name === column)) {
      mainDb.exec(`ALTER TABLE ${table} ADD COLUMN ${column} ${definition}`);
    }
  }
  mainDb.exec('COMMIT');
} catch (error) {
  try { mainDb.exec('ROLLBACK'); } catch { /* Preserve the migration error. */ }
  mainDb.close();
  throw error;
}

function activeDb() {
  return databaseContext.getStore() || mainDb;
}

const db = new Proxy(Object.create(null), {
  get(_target, property) {
    const connection = activeDb();
    const value = Reflect.get(connection, property, connection);
    return typeof value === 'function' ? value.bind(connection) : value;
  },
});

function withDatabase(connection, callback) {
  return databaseContext.run(connection, callback);
}

function inTransaction(work) {
  const connection = activeDb();
  connection.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    connection.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      connection.exec('ROLLBACK');
    } catch {
      // Preserve the original operation error.
    }
    throw error;
  }
}

module.exports = { db, databasePath, inTransaction, withDatabase };
