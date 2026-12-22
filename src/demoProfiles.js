const fs = require('node:fs');
const path = require('node:path');
const { DatabaseSync } = require('node:sqlite');
const { fail } = require('./errors');

const projectRoot = path.resolve(__dirname, '..');
const SEED_VERSION = 'stockwise-retail-demo-v1';
const DEMO_AS_OF = '2026-12-18';

const profiles = [
  {
    id: 'grocery',
    name: 'Grocery / Supermarket',
    description: 'Packaged foods, daily essentials, beverages and household care.',
    categories: [
      ['Grains & Staples', 'Rice, flour, pulses and everyday pantry essentials.'],
      ['Dairy & Bakery', 'Chilled dairy, eggs and fresh bakery basics.'],
      ['Snacks & Packaged Foods', 'Biscuits, snacks, breakfast and convenience foods.'],
      ['Beverages', 'Tea, coffee, juices and packaged drinks.'],
      ['Personal Care', 'Daily hygiene and personal-care essentials.'],
      ['Home Care', 'Cleaning, laundry and paper household products.'],
    ],
    suppliers: ['Madhav Grain & Staples', 'Freshfields Food Supply', 'City Dairy Distributors', 'Sunrise Consumer Goods', 'Metro Beverage Supply'],
    priceBases: [230, 72, 48, 95, 115, 105],
    groups: [
      ['Sona Masoori Rice 5 kg', 'Premium Basmati Rice 5 kg', 'Whole Wheat Atta 5 kg', 'Maida Flour 1 kg', 'Toor Dal 1 kg', 'Moong Dal 1 kg'],
      ['Toned Milk 1 L', 'Fresh Curd 500 g', 'Salted Butter 100 g', 'Whole Wheat Bread', 'Farm Eggs 6 Pack'],
      ['Marie Biscuits 200 g', 'Chocolate Cream Biscuits', 'Classic Potato Chips 100 g', 'Rolled Oats 1 kg', 'Corn Flakes 500 g', 'Instant Noodles 4 Pack'],
      ['Assam Tea 250 g', 'Instant Coffee 100 g', 'Mango Drink 1 L', 'Cola Bottle 750 ml', 'Mineral Water 1 L'],
      ['Herbal Bath Soap 3 Pack', 'Daily Shampoo 180 ml', 'Fluoride Toothpaste 150 g', 'Aloe Hand Wash 250 ml', 'Cotton Sanitary Pads 10 Pack'],
      ['Detergent Powder 1 kg', 'Dishwash Liquid 500 ml', 'Lemon Floor Cleaner 1 L', 'Kitchen Scrub Sponge 3 Pack', 'Facial Tissue Box'],
    ],
  },
  {
    id: 'stationery',
    name: 'Stationery / Bookshop',
    description: 'School, art, office and bookshop supplies.',
    categories: [
      ['Notebooks & Registers', 'Exercise books, registers and journals.'],
      ['Pens & Writing', 'Pens, pencils, markers and refills.'],
      ['Art & Drawing', 'Drawing pads, paints and geometry tools.'],
      ['Paper & Filing', 'Office paper, files, folders and envelopes.'],
      ['School Essentials', 'Everyday classroom and student supplies.'],
      ['Office Desk Supplies', 'Stapling, cutting and desk organization.'],
    ],
    suppliers: ['Papertrail Education Supply', 'Campus Writing House', 'Brightline Art Materials', 'Ledger Office Products', 'Northstar Book Distributors'],
    priceBases: [95, 18, 115, 75, 42, 185],
    groups: [
      ['A4 Ruled Notebook 200 Pages', 'Long Register 300 Pages', 'Pocket Notebook 100 Pages', 'Hardcover Journal', 'Graph Notebook A4', 'Lecture Notebook 5 Subject'],
      ['Blue Ball Pens 10 Pack', 'Black Gel Pen 5 Pack', 'HB Pencils 10 Pack', 'Permanent Marker Set', 'Whiteboard Marker 4 Pack', 'Fountain Pen Starter Set'],
      ['A3 Drawing Book 40 Sheets', 'Watercolour Set 12 Shades', 'Wax Crayons 24 Pack', 'Geometry Box Metal', 'Sketch Pencils 12 Pack'],
      ['A4 Copier Paper 500 Sheets', 'Plastic File Folder 10 Pack', 'Document Envelope 20 Pack', 'Lever Arch File', 'Clear Sheet Protectors 25 Pack'],
      ['Erasers 10 Pack', 'Pencil Sharpeners 5 Pack', 'Wooden Ruler 30 cm', 'Exam Pad A4', 'School Glue Stick 3 Pack'],
      ['Desktop Stapler Standard', 'Staples No. 10 5 Pack', 'Steel Paper Clips 100 Pack', 'Scissors 8 inch', 'Adhesive Tape Dispenser'],
    ],
  },
  {
    id: 'hardware',
    name: 'Hardware / Electrical Store',
    description: 'Tools, electrical fittings, plumbing and building supplies.',
    categories: [
      ['Electrical & Lighting', 'Wiring, switches, fittings and lighting.'],
      ['Hand Tools', 'Everyday measuring, gripping and striking tools.'],
      ['Fasteners & Fixings', 'Screws, nails, wall plugs and fittings.'],
      ['Plumbing & Pipes', 'Pipe fittings, taps, sealants and plumbing tools.'],
      ['Paint & Finishing', 'Interior paint, brushes and surface finishing.'],
      ['Building & Safety', 'Cement, protective gear and site essentials.'],
    ],
    suppliers: ['Voltcraft Electrical Wholesale', 'Forge & Field Tools', 'Anchorpoint Fasteners', 'Clearflow Plumbing Supply', 'Buildmark Materials Depot'],
    priceBases: [185, 460, 85, 260, 690, 540],
    groups: [
      ['LED Bulb 9 W Cool White', 'Copper Wire 1 sq mm 90 m', 'Modular Switch 6 A', 'Extension Board 4 Socket', 'Ceiling Rose Connector', 'LED Batten 20 W'],
      ['Claw Hammer 500 g', 'Combination Pliers 8 inch', 'Tape Measure 5 m', 'Adjustable Spanner 10 inch', 'Screwdriver Set 6 Piece', 'Hand Drill 10 mm'],
      ['Wood Screws 25 mm 100 Pack', 'Concrete Nails 2 inch 100 Pack', 'Wall Plugs 8 mm 50 Pack', 'Hex Bolts M8 20 Pack', 'Assorted Washer Set'],
      ['PVC Pipe 1 inch 3 m', 'PVC Elbow Joint 10 Pack', 'Brass Bib Tap 15 mm', 'PTFE Thread Seal Tape 5 Pack', 'Pipe Wrench 12 inch'],
      ['Interior Emulsion Paint 1 L', 'Synthetic Enamel Paint 1 L', 'Paint Roller 9 inch', 'Angle Paint Brush 2 inch', 'Abrasive Sandpaper 10 Sheet'],
      ['Portland Cement 50 kg', 'Safety Gloves Heavy Duty', 'Protective Safety Goggles', 'Dust Mask 10 Pack', 'Builder Line 100 m'],
    ],
  },
  {
    id: 'beauty',
    name: 'Cosmetics / Beauty Store',
    description: 'Skin care, hair care, cosmetics and beauty accessories.',
    categories: [
      ['Skin Care', 'Cleansers, moisturizers, sunscreen and treatments.'],
      ['Hair Care', 'Shampoo, conditioner, oils and styling products.'],
      ['Makeup', 'Everyday complexion, lip and eye makeup.'],
      ['Fragrance', 'Personal fragrances and deodorants.'],
      ['Body Care', 'Bath and body lotions, washes and care.'],
      ['Beauty Tools & Accessories', 'Brushes, applicators and beauty tools.'],
    ],
    suppliers: ['Petal & Pure Beauty Supply', 'Glossline Cosmetics Wholesale', 'Lustre Haircare Distributors', 'Scentory Personal Care', 'Velvetleaf Beauty Goods'],
    priceBases: [330, 285, 410, 590, 245, 360],
    groups: [
      ['Gentle Face Wash 100 ml', 'Daily Moisturizer 100 ml', 'SPF 50 Sunscreen 50 g', 'Vitamin C Serum 30 ml', 'Micellar Cleansing Water 200 ml', 'Aloe Vera Gel 150 ml'],
      ['Nourishing Shampoo 200 ml', 'Smooth Conditioner 180 ml', 'Coconut Hair Oil 200 ml', 'Anti-Dandruff Shampoo 180 ml', 'Heat Protection Spray 120 ml'],
      ['Matte Lipstick Rosewood', 'Liquid Foundation 30 ml', 'Compact Powder Natural', 'Kajal Eye Pencil', 'Volumizing Mascara', 'Blush Palette 4 Shade'],
      ['Floral Eau de Parfum 50 ml', 'Citrus Body Mist 150 ml', 'Classic Deodorant 150 ml', 'Amber Roll-On Perfume 10 ml', 'Fresh Eau de Toilette 50 ml'],
      ['Shea Body Lotion 250 ml', 'Gentle Body Wash 250 ml', 'Hand Cream 75 ml', 'Exfoliating Body Scrub 200 g', 'Lip Balm SPF 15'],
      ['Professional Makeup Brush Set', 'Blending Sponge 2 Pack', 'Stainless Steel Nail Kit', 'Hair Sectioning Clips 6 Pack', 'Travel Makeup Mirror'],
    ],
  },
];

const databaseCache = new Map();

function getProfile(profileId) {
  return profiles.find(profile => profile.id === profileId) || null;
}

function demoDatabasePath(profileId) {
  const profile = getProfile(profileId);
  if (!profile) fail(400, 'INVALID_BUSINESS_PROFILE', 'Choose one of the supported business profiles.');
  const root = path.resolve(process.env.DEMO_DB_DIR || path.join(projectRoot, 'data', 'demo-profiles'));
  return path.join(root, `${profile.id}.sqlite`);
}

function ensureSchema(database) {
  database.exec('PRAGMA foreign_keys = ON');
  database.exec('PRAGMA busy_timeout = 5000');
  database.exec(`
    CREATE TABLE IF NOT EXISTS categories (
      category_id INTEGER PRIMARY KEY AUTOINCREMENT,
      category_name TEXT NOT NULL,
      description TEXT NOT NULL DEFAULT ''
    );
    CREATE TABLE IF NOT EXISTS suppliers (
      supplier_id INTEGER PRIMARY KEY AUTOINCREMENT,
      supplier_name TEXT NOT NULL,
      phone TEXT,
      email TEXT,
      address TEXT
    );
    CREATE TABLE IF NOT EXISTS products (
      product_id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_name TEXT NOT NULL,
      purchase_price REAL DEFAULT 0.0,
      selling_price REAL NOT NULL,
      stock_quantity INTEGER NOT NULL,
      category_id INTEGER DEFAULT 0,
      supplier_id INTEGER DEFAULT 0,
      threshold INTEGER DEFAULT 5,
      reorder_quantity INTEGER DEFAULT 10,
      notes TEXT,
      image_url TEXT
    );
    CREATE TABLE IF NOT EXISTS purchases (
      purchase_id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER NOT NULL,
      supplier_id INTEGER DEFAULT 0,
      quantity INTEGER NOT NULL,
      purchase_price REAL NOT NULL,
      total_cost REAL DEFAULT 0.0,
      timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
      notes TEXT
    );
    CREATE TABLE IF NOT EXISTS sales (
      sale_id INTEGER PRIMARY KEY AUTOINCREMENT,
      product_id INTEGER,
      item_name TEXT NOT NULL,
      quantity INTEGER NOT NULL,
      price_per_unit REAL NOT NULL,
      total_amount REAL NOT NULL,
      timestamp TEXT,
      FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT
    );
    CREATE TABLE IF NOT EXISTS demo_metadata (
      profile_id TEXT PRIMARY KEY,
      seed_version TEXT NOT NULL,
      seeded_at TEXT NOT NULL,
      label TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_demo_sales_timestamp ON sales(timestamp);
    CREATE INDEX IF NOT EXISTS idx_demo_purchases_timestamp ON purchases(timestamp);
    CREATE INDEX IF NOT EXISTS idx_demo_products_category ON products(category_id);
    CREATE INDEX IF NOT EXISTS idx_demo_products_supplier ON products(supplier_id);
  `);
}

function getDemoDatabase(profileId) {
  const filePath = demoDatabasePath(profileId);
  const cached = databaseCache.get(filePath);
  if (cached) return cached;
  fs.mkdirSync(path.dirname(filePath), { recursive: true });
  const database = new DatabaseSync(filePath);
  try {
    ensureSchema(database);
  } catch (error) {
    database.close();
    throw error;
  }
  databaseCache.set(filePath, database);
  return database;
}

function roundMoney(value) {
  return Math.round((value + Number.EPSILON) * 100) / 100;
}

function toDemoTimestamp(daysAgo, hour) {
  const asOf = new Date(`${DEMO_AS_OF}T12:00:00.000Z`);
  asOf.setUTCDate(asOf.getUTCDate() - daysAgo);
  asOf.setUTCHours(hour, (daysAgo * 7) % 60, 0, 0);
  return asOf.toISOString();
}

function buildSeed(profile) {
  const productSpecs = profile.groups.flatMap((names, categoryIndex) => names.map((name, itemIndex) => {
    const productIndex = profile.groups.slice(0, categoryIndex).reduce((total, group) => total + group.length, 0) + itemIndex;
    const base = profile.priceBases[categoryIndex];
    const sellingPrice = roundMoney(base * (1 + ((productIndex * 17) % 19) / 100));
    const purchasePrice = roundMoney(sellingPrice * (0.62 + ((productIndex * 13) % 19) / 100));
    const threshold = productIndex >= 24 && productIndex <= 28 ? 8 : 5;
    return { productIndex, name, categoryIndex, supplierIndex: productIndex % profile.suppliers.length, sellingPrice, purchasePrice, threshold };
  }));

  const purchaseRows = Array.from({ length: 20 }, (_, index) => {
    const productIndex = index;
    const product = productSpecs[productIndex];
    const quantity = 18 + (index % 10);
    const purchasePrice = roundMoney(product.purchasePrice * (0.93 + (index % 4) * 0.025));
    return {
      id: index + 1,
      productIndex,
      supplierIndex: product.supplierIndex,
      quantity,
      purchasePrice,
      totalCost: roundMoney(quantity * purchasePrice),
      timestamp: toDemoTimestamp(86 - index * 2, 9 + (index % 8)),
      notes: `SIMULATED DEMO · Replenishment ${index + 1} · Not a real transaction.`,
    };
  });

  const saleRows = Array.from({ length: 40 }, (_, index) => ({
    id: index + 1,
    productIndex: index % 29,
    quantity: 1 + ((index * 7) % 3),
    timestamp: toDemoTimestamp(46 - Math.floor(index * 45 / 39), 10 + (index % 9)),
  }));

  const purchased = new Array(productSpecs.length).fill(0);
  const sold = new Array(productSpecs.length).fill(0);
  for (const purchase of purchaseRows) purchased[purchase.productIndex] += purchase.quantity;
  for (const sale of saleRows) sold[sale.productIndex] += sale.quantity;

  for (const product of productSpecs) {
    const index = product.productIndex;
    const desiredFinalStock = index <= 19
      ? 36 + (index % 10)
      : index <= 23
        ? 9 + (index % 4)
        : index <= 28
          ? index - 23
          : index <= 30
            ? 0
            : 18;
    product.openingStock = desiredFinalStock + sold[index] - purchased[index];
    if (product.openingStock < 0) throw new Error(`Demo stock fixture is invalid for ${product.name}.`);
    product.expectedFinalStock = desiredFinalStock;
  }

  return { productSpecs, purchaseRows, saleRows };
}

function seedDemoProfile(profileId, action = 'load') {
  const profile = getProfile(profileId);
  if (!profile) fail(404, 'BUSINESS_PROFILE_NOT_FOUND', 'Business profile not found.');
  if (!['load', 'reset'].includes(action)) fail(400, 'INVALID_DEMO_ACTION', 'Action must be load or reset.');
  const database = getDemoDatabase(profileId);
  const metadata = database.prepare('SELECT * FROM demo_metadata WHERE profile_id = ?').get(profileId);

  if (action === 'load' && metadata) {
    return { profile_id: profileId, already_loaded: true, reset: false, counts: demoCounts(database), seed_version: metadata.seed_version };
  }

  const businessRows = ['categories', 'suppliers', 'products', 'purchases', 'sales']
    .reduce((total, table) => total + database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count, 0);
  if (action === 'load' && businessRows > 0) {
    fail(409, 'DEMO_PROFILE_NOT_EMPTY', 'This isolated demo database already contains records without a seed manifest. Use the confirmed reset action to replace only this demo profile.');
  }

  const { productSpecs, purchaseRows, saleRows } = buildSeed(profile);
  database.exec('BEGIN IMMEDIATE');
  try {
    if (action === 'reset') {
      database.exec('DELETE FROM sales; DELETE FROM purchases; DELETE FROM products; DELETE FROM categories; DELETE FROM suppliers; DELETE FROM demo_metadata;');
      database.prepare("DELETE FROM sqlite_sequence WHERE name IN ('sales', 'purchases', 'products', 'categories', 'suppliers')").run();
    }

    const insertCategory = database.prepare('INSERT INTO categories (category_id, category_name, description) VALUES (?, ?, ?)');
    profile.categories.forEach(([name, description], index) => insertCategory.run(index + 1, name, description));

    const insertSupplier = database.prepare('INSERT INTO suppliers (supplier_id, supplier_name, phone, email, address) VALUES (?, ?, ?, ?, ?)');
    profile.suppliers.forEach((name, index) => insertSupplier.run(index + 1, name, `000 000 ${String(1001 + index).slice(-4)}`, `orders${index + 1}@${profileId}-supplier.example`, `Wholesale district, Pune, Maharashtra · DEMO`));

    const insertProduct = database.prepare(`INSERT INTO products
      (product_id, product_name, purchase_price, selling_price, stock_quantity, category_id, supplier_id, threshold, reorder_quantity, notes, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const product of productSpecs) {
      insertProduct.run(
        product.productIndex + 1,
        product.name,
        product.purchasePrice,
        product.sellingPrice,
        product.openingStock,
        product.categoryIndex + 1,
        product.supplierIndex + 1,
        product.threshold,
        10,
        'SIMULATED DEMO PRODUCT · Not a real inventory record.',
        `/assets/products/${profileId}/${String(product.productIndex + 1).padStart(2, '0')}.svg`,
      );
    }

    const insertPurchase = database.prepare(`INSERT INTO purchases
      (purchase_id, product_id, supplier_id, quantity, purchase_price, total_cost, timestamp, notes)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)`);
    for (const purchase of purchaseRows) {
      const product = database.prepare('SELECT stock_quantity, purchase_price FROM products WHERE product_id = ?').get(purchase.productIndex + 1);
      insertPurchase.run(purchase.id, purchase.productIndex + 1, purchase.supplierIndex + 1, purchase.quantity, purchase.purchasePrice, purchase.totalCost, purchase.timestamp, purchase.notes);
      const newStock = product.stock_quantity + purchase.quantity;
      const averageCost = roundMoney(((product.stock_quantity * product.purchase_price) + (purchase.quantity * purchase.purchasePrice)) / newStock);
      database.prepare('UPDATE products SET stock_quantity = ?, purchase_price = ? WHERE product_id = ?').run(newStock, averageCost, purchase.productIndex + 1);
    }

    const insertSale = database.prepare(`INSERT INTO sales
      (sale_id, product_id, item_name, quantity, price_per_unit, total_amount, timestamp)
      VALUES (?, ?, ?, ?, ?, ?, ?)`);
    for (const sale of saleRows) {
      const product = productSpecs[sale.productIndex];
      const update = database.prepare('UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ? AND stock_quantity >= ?').run(sale.quantity, sale.productIndex + 1, sale.quantity);
      if (Number(update.changes) !== 1) throw new Error(`Demo sale fixture would overdraw stock for ${product.name}.`);
      insertSale.run(sale.id, sale.productIndex + 1, product.name, sale.quantity, product.sellingPrice, roundMoney(sale.quantity * product.sellingPrice), sale.timestamp);
    }

    const insertedAt = `${DEMO_AS_OF}T12:00:00.000Z`;
    database.prepare('INSERT INTO demo_metadata (profile_id, seed_version, seeded_at, label) VALUES (?, ?, ?, ?)')
      .run(profileId, SEED_VERSION, insertedAt, `SIMULATED DEMO DATA · ${profile.name}`);

    const counts = demoCounts(database);
    if (counts.products !== productSpecs.length || counts.categories !== 6 || counts.suppliers !== 5 || counts.purchases !== 20 || counts.sales !== 40) {
      throw new Error('The demo seed did not create the expected record counts.');
    }
    const mismatchedStock = productSpecs.some(product => database.prepare(
      'SELECT stock_quantity FROM products WHERE product_id = ?'
    ).get(product.productIndex + 1).stock_quantity !== product.expectedFinalStock);
    const lowCount = counts.low_stock_products;
    const outCount = counts.out_of_stock_products;
    if (mismatchedStock || lowCount !== 5 || outCount !== 2) throw new Error('Demo inventory integrity check failed.');

    database.exec('COMMIT');
    return { profile_id: profileId, already_loaded: false, reset: action === 'reset', seed_version: SEED_VERSION, counts: demoCounts(database) };
  } catch (error) {
    try { database.exec('ROLLBACK'); } catch { /* Keep the seed error. */ }
    throw error;
  }
}

function demoCounts(database) {
  const counts = {};
  for (const table of ['products', 'categories', 'suppliers', 'purchases', 'sales']) {
    counts[table] = database.prepare(`SELECT COUNT(*) AS count FROM ${table}`).get().count;
  }
  counts.low_stock_products = database.prepare('SELECT COUNT(*) AS count FROM products WHERE stock_quantity > 0 AND stock_quantity <= COALESCE(threshold, 5)').get().count;
  counts.out_of_stock_products = database.prepare('SELECT COUNT(*) AS count FROM products WHERE stock_quantity = 0').get().count;
  return counts;
}

function profileStatus(profile) {
  const filePath = demoDatabasePath(profile.id);
  if (!fs.existsSync(filePath)) return { initialized: false, seeded: false, counts: { products: 0, categories: 0, suppliers: 0, purchases: 0, sales: 0, low_stock_products: 0, out_of_stock_products: 0 } };
  const database = getDemoDatabase(profile.id);
  const metadata = database.prepare('SELECT seed_version, seeded_at, label FROM demo_metadata WHERE profile_id = ?').get(profile.id);
  return { initialized: true, seeded: Boolean(metadata), seed_version: metadata?.seed_version || null, seeded_at: metadata?.seeded_at || null, label: metadata?.label || null, counts: demoCounts(database) };
}

function listBusinessProfiles(activeProfile = 'existing') {
  return {
    active_profile: activeProfile,
    existing_workspace: { id: 'existing', name: 'Existing workspace', simulated: false },
    profiles: profiles.map(profile => ({ id: profile.id, name: profile.name, description: profile.description, simulated: true, status: profileStatus(profile) })),
    seed_version: SEED_VERSION,
    demo_as_of: DEMO_AS_OF,
  };
}

function closeDemoDatabases() {
  for (const database of databaseCache.values()) database.close();
  databaseCache.clear();
}

module.exports = { profiles, getProfile, getDemoDatabase, seedDemoProfile, listBusinessProfiles, closeDemoDatabases, SEED_VERSION };
