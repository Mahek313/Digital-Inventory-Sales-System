
const path = require('node:path');
const fs = require('node:fs');
const { DatabaseSync } = require('node:sqlite');

const projectRoot = path.resolve(__dirname, '..');
const configuredPath = process.env.DB_PATH || './inventory.db';
const databasePath = path.isAbsolute(configuredPath)
  ? configuredPath
  : path.resolve(projectRoot, configuredPath);

if (!fs.existsSync(databasePath)) {
  throw new Error(`Configured SQLite database does not exist: ${databasePath}`);
}

const db = new DatabaseSync(databasePath);
db.exec('PRAGMA foreign_keys = ON');
db.exec('PRAGMA busy_timeout = 5000');

const requiredTables = ['products', 'categories', 'suppliers', 'purchases', 'sales'];
const existingTables = new Set(
  db.prepare("SELECT name FROM sqlite_master WHERE type = 'table'").all().map((row) => row.name)
);

const missingTables = requiredTables.filter((name) => !existingTables.has(name));

if (missingTables.length) {
  db.close();
  throw new Error(`Configured SQLite database is missing required tables: ${missingTables.join(', ')}`);
}

// Safely add the category description column if it doesn't exist.
const categoryColumns = db.prepare('PRAGMA table_info(categories)').all();
const hasDescription = categoryColumns.some((column) => column.name === 'description');

if (!hasDescription) {
  db.exec("ALTER TABLE categories ADD COLUMN description TEXT NOT NULL DEFAULT ''");
}

function inTransaction(work) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = work();
    db.exec('COMMIT');
    return result;
  } catch (error) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // Preserve the original operation error.
    }
    throw error;
  }
}

module.exports = { db, databasePath, inTransaction };
