
#include "InventoryService.h"
#include <iostream>
#include <cmath>
#include <cstdlib>

using namespace std;

InventoryService::InventoryService() : db(nullptr) {
    if (!open("inventory.db")) {
        cerr << "[Fatal Error] Failed to initialize database and migration layer. Exiting.\n";
        exit(1);
    }
}

InventoryService::~InventoryService() {
    if (db) {
        sqlite3_close(db);
    }
}

bool InventoryService::open(const string& filename) {
    if (db) {
        int closeRc = sqlite3_close_v2(db);
        db = nullptr;
        if (closeRc != SQLITE_OK) {
            cerr << "[SQL Error] Failed to close the previous database connection: "
                 << sqlite3_errstr(closeRc) << endl;
            return false;
        }
    }

    auto closeDatabase = [&]() {
        if (db) {
            int closeRc = sqlite3_close_v2(db);
            db = nullptr;
            if (closeRc != SQLITE_OK) {
                cerr << "[SQL Error] Failed to close database after initialization failure: "
                     << sqlite3_errstr(closeRc) << endl;
            }
        }
    };

    int rc = sqlite3_open(filename.c_str(), &db);

    if (rc != SQLITE_OK) {
        cerr << "[SQL Error] Can't open database: "
             << (db ? sqlite3_errmsg(db) : sqlite3_errstr(rc)) << endl;
        closeDatabase();
        return false;
    }

    char* errMsg = nullptr;
    rc = sqlite3_exec(db, "PRAGMA foreign_keys = ON;", nullptr, nullptr, &errMsg);
    if (rc != SQLITE_OK) {
        string error = errMsg ? errMsg : sqlite3_errmsg(db);
        sqlite3_free(errMsg);
        cerr << "[SQL Error] Failed to enable foreign keys: " << error << endl;
        closeDatabase();
        return false;
    }
    sqlite3_free(errMsg);

    sqlite3_stmt* foreignKeysStmt = nullptr;
    rc = sqlite3_prepare_v2(db, "PRAGMA foreign_keys;", -1, &foreignKeysStmt, nullptr);
    if (rc != SQLITE_OK) {
        string error = sqlite3_errmsg(db);
        sqlite3_finalize(foreignKeysStmt);
        cerr << "[SQL Error] Failed to verify that foreign keys are enabled: "
             << error << endl;
        closeDatabase();
        return false;
    }

    rc = sqlite3_step(foreignKeysStmt);
    bool foreignKeysEnabled =
        rc == SQLITE_ROW && sqlite3_column_int(foreignKeysStmt, 0) == 1;
    int finalizeRc = sqlite3_finalize(foreignKeysStmt);
    if (!foreignKeysEnabled || finalizeRc != SQLITE_OK) {
        cerr << "[SQL Error] Failed to verify that foreign keys are enabled: "
             << (rc != SQLITE_ROW ? sqlite3_errmsg(db) :
                 (finalizeRc != SQLITE_OK ? sqlite3_errmsg(db) :
                  "PRAGMA foreign_keys did not return ON."))
             << endl;
        closeDatabase();
        return false;
    }

    if (!checkAndMigrateSchema()) {
        closeDatabase();
        return false;
    }

    return true;
}

bool InventoryService::columnExists(
    const string& tableName,
    const string& columnName
) {
    string query = "PRAGMA table_info(" + tableName + ");";
    sqlite3_stmt* stmt = nullptr;
    bool exists = false;

    if (sqlite3_prepare_v2(db, query.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
        while (sqlite3_step(stmt) == SQLITE_ROW) {
            const char* colName =
                reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

            if (colName && columnName == colName) {
                exists = true;
                break;
            }
        }

        sqlite3_finalize(stmt);
    }

    return exists;
}

bool InventoryService::executeMigrationStep(
    const string& sql,
    string& errorMsg
) {
    char* errMsg = nullptr;

    int rc = sqlite3_exec(db, sql.c_str(), nullptr, nullptr, &errMsg);

    if (rc != SQLITE_OK) {
        errorMsg = errMsg ? errMsg : "Unknown SQLite migration error";
        sqlite3_free(errMsg);
        return false;
    }

    return true;
}

bool InventoryService::checkAndMigrateSchema() {
    string err;

    // 1. Create tables if they do not exist

    string sqlProducts =
        "CREATE TABLE IF NOT EXISTS products ("
        "product_id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "product_name TEXT NOT NULL, "
        "purchase_price REAL DEFAULT 0.0, "
        "selling_price REAL NOT NULL, "
        "stock_quantity INTEGER NOT NULL DEFAULT 0, "
        "category_id INTEGER DEFAULT 0, "
        "supplier_id INTEGER DEFAULT 0, "
        "threshold INTEGER DEFAULT 5, "
        "reorder_quantity INTEGER DEFAULT 10, "
        "notes TEXT);";

    string sqlCategories =
        "CREATE TABLE IF NOT EXISTS categories ("
        "category_id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "category_name TEXT NOT NULL);";

    string sqlSuppliers =
        "CREATE TABLE IF NOT EXISTS suppliers ("
        "supplier_id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "supplier_name TEXT NOT NULL, "
        "phone TEXT, "
        "email TEXT, "
        "address TEXT);";

    string sqlPurchases =
        "CREATE TABLE IF NOT EXISTS purchases ("
        "purchase_id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "product_id INTEGER NOT NULL, "
        "supplier_id INTEGER DEFAULT 0, "
        "quantity INTEGER NOT NULL, "
        "purchase_price REAL NOT NULL, "
        "total_cost REAL DEFAULT 0.0, "
        "timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, "
        "notes TEXT);";

    if (!executeMigrationStep(sqlProducts, err) ||
        !executeMigrationStep(sqlCategories, err) ||
        !executeMigrationStep(sqlSuppliers, err) ||
        !executeMigrationStep(sqlPurchases, err)) {
        cerr << "[Migration Error] Table creation failed: "
             << err << endl;
        return false;
    }

    // 2. Check which legacy columns exist

    bool hasDescription =
        columnExists("products", "description");

    bool hasLowStockThreshold =
        columnExists("products", "low_stock_threshold");

    bool needsNotes =
        !columnExists("products", "notes");

    bool needsThreshold =
        !columnExists("products", "threshold");

    bool hasTotalAmount =
        columnExists("purchases", "total_amount");

    bool hasPurchaseDate =
        columnExists("purchases", "purchase_date");

    bool needsTotalCost =
        !columnExists("purchases", "total_cost");

    bool needsTimestamp =
        !columnExists("purchases", "timestamp");

    // 3. Migrate Products table

    if (!columnExists("products", "purchase_price") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN purchase_price REAL DEFAULT 0.0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("products", "selling_price") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN selling_price REAL DEFAULT 0.0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("products", "stock_quantity") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN stock_quantity INTEGER DEFAULT 0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("products", "category_id") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN category_id INTEGER DEFAULT 0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("products", "supplier_id") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN supplier_id INTEGER DEFAULT 0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (needsThreshold &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN threshold INTEGER DEFAULT 5;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("products", "reorder_quantity") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN reorder_quantity INTEGER DEFAULT 10;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (needsNotes &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN notes TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    // 4. Backfill legacy Products data

    if (needsNotes && hasDescription) {
        if (!executeMigrationStep(
            "UPDATE products SET notes = description;",
            err)) {
            cerr << "[Migration Error] " << err << endl;
            return false;
        }
    }

    if (needsThreshold && hasLowStockThreshold) {
        if (!executeMigrationStep(
            "UPDATE products SET threshold = low_stock_threshold;",
            err)) {
            cerr << "[Migration Error] " << err << endl;
            return false;
        }
    }

    // Preserve legacy product timestamps

    if (!columnExists("products", "created_at") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN created_at TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("products", "updated_at") &&
        !executeMigrationStep(
            "ALTER TABLE products ADD COLUMN updated_at TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    // 5. Migrate Purchases table

    if (!columnExists("purchases", "supplier_id") &&
        !executeMigrationStep(
            "ALTER TABLE purchases ADD COLUMN supplier_id INTEGER DEFAULT 0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (needsTotalCost &&
        !executeMigrationStep(
            "ALTER TABLE purchases ADD COLUMN total_cost REAL DEFAULT 0.0;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (needsTimestamp &&
        !executeMigrationStep(
            "ALTER TABLE purchases ADD COLUMN timestamp DATETIME;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("purchases", "notes") &&
        !executeMigrationStep(
            "ALTER TABLE purchases ADD COLUMN notes TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    // 6. Backfill legacy Purchases data

    if (needsTotalCost && hasTotalAmount) {
        if (!executeMigrationStep(
            "UPDATE purchases SET total_cost = total_amount;",
            err)) {
            cerr << "[Migration Error] " << err << endl;
            return false;
        }
    }

    if (needsTimestamp && hasPurchaseDate) {
        if (!executeMigrationStep(
            "UPDATE purchases SET timestamp = purchase_date;",
            err)) {
            cerr << "[Migration Error] " << err << endl;
            return false;
        }
    }

    // 7. Migrate Suppliers table

    if (!columnExists("suppliers", "phone") &&
        !executeMigrationStep(
            "ALTER TABLE suppliers ADD COLUMN phone TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("suppliers", "email") &&
        !executeMigrationStep(
            "ALTER TABLE suppliers ADD COLUMN email TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    if (!columnExists("suppliers", "address") &&
        !executeMigrationStep(
            "ALTER TABLE suppliers ADD COLUMN address TEXT;",
            err)) {
        cerr << "[Migration Error] " << err << endl;
        return false;
    }

    cout << "[Migration] Database schema checked successfully.\n";
    return true;
}

// ==================== PRODUCT OPERATIONS ====================

bool InventoryService::addProduct(
    const Product& product,
    string& errorMsg
) {
    if (product.productName.empty()) {
        errorMsg = "Product name cannot be empty.";
        return false;
    }

    if (!isfinite(product.purchasePrice) || product.purchasePrice < 0) {
        errorMsg = "Purchase price must be a finite, non-negative value.";
        return false;
    }

    if (!isfinite(product.sellingPrice) || product.sellingPrice < 0) {
        errorMsg = "Selling price must be a finite, non-negative value.";
        return false;
    }

    if (product.stockQuantity < 0) {
        errorMsg = "Stock quantity cannot be negative.";
        return false;
    }

    if (product.categoryId < 0 || product.supplierId < 0) {
        errorMsg = "Category ID and Supplier ID cannot be negative.";
        return false;
    }

    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql =
        "INSERT INTO products "
        "(product_name, purchase_price, selling_price, stock_quantity, "
        "category_id, supplier_id, threshold, reorder_quantity, notes) "
        "VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?);";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 2, product.purchasePrice);
    sqlite3_bind_double(stmt, 3, product.sellingPrice);
    sqlite3_bind_int(stmt, 4, product.stockQuantity);
    sqlite3_bind_int(stmt, 5, product.categoryId);
    sqlite3_bind_int(stmt, 6, product.supplierId);
    sqlite3_bind_int(stmt, 7, product.threshold > 0 ? product.threshold : 5);
    sqlite3_bind_int(stmt, 8, product.reorderQuantity > 0 ? product.reorderQuantity : 10);
    sqlite3_bind_text(stmt, 9, product.notes.c_str(), -1, SQLITE_TRANSIENT);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::updateProduct(
    int productId,
    const Product& product,
    string& errorMsg
) {
    if (productId <= 0) {
        errorMsg = "Invalid product ID.";
        return false;
    }

    if (product.productName.empty()) {
        errorMsg = "Product name cannot be empty.";
        return false;
    }

    if (!isfinite(product.purchasePrice) || product.purchasePrice < 0) {
        errorMsg = "Purchase price must be a finite, non-negative value.";
        return false;
    }

    if (!isfinite(product.sellingPrice) || product.sellingPrice < 0) {
        errorMsg = "Selling price must be a finite, non-negative value.";
        return false;
    }

    if (product.stockQuantity < 0) {
        errorMsg = "Stock quantity cannot be negative.";
        return false;
    }

    if (product.categoryId < 0 || product.supplierId < 0) {
        errorMsg = "Category ID and Supplier ID cannot be negative.";
        return false;
    }

    if (product.threshold < 0 || product.reorderQuantity < 0) {
        errorMsg = "Threshold and reorder quantity cannot be negative.";
        return false;
    }

    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql =
        "UPDATE products SET product_name = ?, purchase_price = ?, "
        "selling_price = ?, stock_quantity = ?, category_id = ?, "
        "supplier_id = ?, threshold = ?, reorder_quantity = ?, notes = ? "
        "WHERE product_id = ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 2, product.purchasePrice);
    sqlite3_bind_double(stmt, 3, product.sellingPrice);
    sqlite3_bind_int(stmt, 4, product.stockQuantity);
    sqlite3_bind_int(stmt, 5, product.categoryId);
    sqlite3_bind_int(stmt, 6, product.supplierId);
    sqlite3_bind_int(stmt, 7, product.threshold);
    sqlite3_bind_int(stmt, 8, product.reorderQuantity);
    sqlite3_bind_text(stmt, 9, product.notes.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 10, productId);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Product ID not found for update.";
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::deleteProduct(int productId, string& errorMsg) {
    if (productId <= 0) {
        errorMsg = "Invalid product ID.";
        return false;
    }

    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql = "DELETE FROM products WHERE product_id = ?;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_int(stmt, 1, productId);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Product ID not found for deletion.";
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::searchProductByName(
    const string& name,
    vector<Product>& results
) {
    if (!db) {
        results.clear();
        return false;
    }

    string sql =
        "SELECT product_id, product_name, purchase_price, selling_price, "
        "stock_quantity, category_id, supplier_id, threshold, "
        "reorder_quantity, notes FROM products WHERE product_name LIKE ?;";

    sqlite3_stmt* stmt;
    string searchPattern = "%" + name + "%";

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    sqlite3_bind_text(stmt, 1, searchPattern.c_str(), -1, SQLITE_TRANSIENT);

    results.clear();

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Product p;

        p.productId = sqlite3_column_int(stmt, 0);

        const char* pName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        p.productName = pName ? pName : "";
        p.purchasePrice = sqlite3_column_double(stmt, 2);
        p.sellingPrice = sqlite3_column_double(stmt, 3);
        p.stockQuantity = sqlite3_column_int(stmt, 4);
        p.categoryId = sqlite3_column_int(stmt, 5);
        p.supplierId = sqlite3_column_int(stmt, 6);
        p.threshold = sqlite3_column_int(stmt, 7);
        p.reorderQuantity = sqlite3_column_int(stmt, 8);

        const char* notesText =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9));

        p.notes = notesText ? notesText : "";

        results.push_back(p);
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::getProductById(int productId, Product& product) {
    if (!db) {
        return false;
    }

    string sql =
        "SELECT product_id, product_name, purchase_price, selling_price, "
        "stock_quantity, category_id, supplier_id, threshold, "
        "reorder_quantity, notes FROM products WHERE product_id = ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    sqlite3_bind_int(stmt, 1, productId);

    bool found = false;

    if (sqlite3_step(stmt) == SQLITE_ROW) {
        product.productId = sqlite3_column_int(stmt, 0);

        const char* pName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        product.productName = pName ? pName : "";
        product.purchasePrice = sqlite3_column_double(stmt, 2);
        product.sellingPrice = sqlite3_column_double(stmt, 3);
        product.stockQuantity = sqlite3_column_int(stmt, 4);
        product.categoryId = sqlite3_column_int(stmt, 5);
        product.supplierId = sqlite3_column_int(stmt, 6);
        product.threshold = sqlite3_column_int(stmt, 7);
        product.reorderQuantity = sqlite3_column_int(stmt, 8);

        const char* notesText =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 9));

        product.notes = notesText ? notesText : "";
        found = true;
    }

    sqlite3_finalize(stmt);
    return found;
}

bool InventoryService::viewInventory() {
    if (!db) {
        return false;
    }

    string sql =
        "SELECT product_id, product_name, purchase_price, "
        "selling_price, stock_quantity FROM products;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    cout << "\n--- CURRENT INVENTORY ---\n";

    bool found = false;

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        found = true;

        const char* pName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        cout << "ID: " << sqlite3_column_int(stmt, 0)
             << " | Name: " << (pName ? pName : "N/A")
             << " | Buy: $" << sqlite3_column_double(stmt, 2)
             << " | Sell: $" << sqlite3_column_double(stmt, 3)
             << " | Stock: " << sqlite3_column_int(stmt, 4) << endl;
    }

    if (!found) {
        cout << "No products found in inventory.\n";
    }

    cout << "-------------------------\n";

    sqlite3_finalize(stmt);
    return true;
}

// ==================== CATEGORY OPERATIONS ====================

bool InventoryService::addCategory(
    const string& categoryName,
    string& errorMsg
) {
    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql = "INSERT INTO categories (category_name) VALUES (?);";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, categoryName.c_str(), -1, SQLITE_TRANSIENT);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::updateCategory(
    int categoryId,
    const string& newCategoryName,
    string& errorMsg
) {
    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql =
        "UPDATE categories SET category_name = ? WHERE category_id = ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, newCategoryName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 2, categoryId);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Category ID not found.";
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::deleteCategory(int categoryId, string& errorMsg) {
    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql = "DELETE FROM categories WHERE category_id = ?;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_int(stmt, 1, categoryId);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Category ID not found.";
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::viewCategories(vector<Category>& categories) {
    if (!db) {
        categories.clear();
        return false;
    }

    string sql = "SELECT category_id, category_name FROM categories;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    categories.clear();

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Category c;

        c.categoryId = sqlite3_column_int(stmt, 0);

        const char* cName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        c.categoryName = cName ? cName : "";
        categories.push_back(c);
    }

    sqlite3_finalize(stmt);
    return true;
}

// ==================== SUPPLIER OPERATIONS ====================

bool InventoryService::addSupplier(
    const string& supplierName,
    const string& phone,
    const string& email,
    const string& address,
    string& errorMsg
) {
    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql =
        "INSERT INTO suppliers (supplier_name, phone, email, address) "
        "VALUES (?, ?, ?, ?);";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, supplierName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, address.c_str(), -1, SQLITE_TRANSIENT);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::updateSupplier(
    int supplierId,
    const Supplier& supplier,
    string& errorMsg
) {
    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql =
        "UPDATE suppliers SET supplier_name = ?, phone = ?, email = ?, "
        "address = ? WHERE supplier_id = ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, supplier.supplierName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, supplier.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, supplier.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, supplier.address.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(stmt, 5, supplierId);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Supplier ID not found.";
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::deleteSupplier(int supplierId, string& errorMsg) {
    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    string sql = "DELETE FROM suppliers WHERE supplier_id = ?;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_int(stmt, 1, supplierId);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Supplier ID not found.";
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::searchSupplierByName(
    const string& name,
    vector<Supplier>& results
) {
    if (!db) {
        results.clear();
        return false;
    }

    string sql =
        "SELECT supplier_id, supplier_name, phone, email, address "
        "FROM suppliers WHERE supplier_name LIKE ?;";

    sqlite3_stmt* stmt;
    string searchPattern = "%" + name + "%";

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    sqlite3_bind_text(stmt, 1, searchPattern.c_str(), -1, SQLITE_TRANSIENT);

    results.clear();

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Supplier s;

        s.supplierId = sqlite3_column_int(stmt, 0);

        const char* nameTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        const char* phoneTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2));

        const char* emailTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3));

        const char* addressTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4));

        s.supplierName = nameTxt ? nameTxt : "";
        s.phone = phoneTxt ? phoneTxt : "";
        s.email = emailTxt ? emailTxt : "";
        s.address = addressTxt ? addressTxt : "";

        results.push_back(s);
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::viewSuppliers(vector<Supplier>& suppliers) {
    if (!db) {
        suppliers.clear();
        return false;
    }

    string sql =
        "SELECT supplier_id, supplier_name, phone, email, address FROM suppliers;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    suppliers.clear();

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Supplier s;

        s.supplierId = sqlite3_column_int(stmt, 0);

        const char* nameTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        const char* phoneTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2));

        const char* emailTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3));

        const char* addressTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4));

        s.supplierName = nameTxt ? nameTxt : "";
        s.phone = phoneTxt ? phoneTxt : "";
        s.email = emailTxt ? emailTxt : "";
        s.address = addressTxt ? addressTxt : "";

        suppliers.push_back(s);
    }

    sqlite3_finalize(stmt);
    return true;
}

// ==================== PURCHASE OPERATIONS ====================

bool InventoryService::recordPurchase(
    int productId,
    int quantity,
    double purchasePrice,
    string& errorMsg
) {
    return recordPurchase(productId, 0, quantity, purchasePrice, errorMsg);
}

bool InventoryService::recordPurchase(
    int productId,
    int supplierId,
    int quantity,
    double purchasePrice,
    string& errorMsg
) {
    errorMsg.clear();

    if (!db) {
        errorMsg = "Database is not open.";
        return false;
    }

    if (productId <= 0) {
        errorMsg = "Product ID must be greater than 0.";
        return false;
    }

    if (quantity <= 0) {
        errorMsg = "Restock quantity must be greater than 0.";
        return false;
    }

    if (supplierId < 0) {
        errorMsg = "Supplier ID cannot be negative.";
        return false;
    }

    if (!isfinite(purchasePrice) || purchasePrice < 0) {
        errorMsg = "Purchase price must be finite and cannot be negative.";
        return false;
    }

    double totalCost = static_cast<double>(quantity) * purchasePrice;
    if (!isfinite(totalCost)) {
        errorMsg = "Total purchase cost is outside the supported numeric range.";
        return false;
    }

    char* errMsg = nullptr;
    int rc = sqlite3_exec(db, "BEGIN IMMEDIATE;", nullptr, nullptr, &errMsg);
    if (rc != SQLITE_OK) {
        errorMsg = string("Begin Transaction Failed: ") +
                   (errMsg ? errMsg : sqlite3_errmsg(db));
        sqlite3_free(errMsg);
        return false;
    }

    auto rollbackWithError = [&](const string& operationError) {
        errorMsg = operationError;
        char* rollbackErr = nullptr;
        int rollbackRc = sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, &rollbackErr);
        if (rollbackRc != SQLITE_OK) {
            string rollbackError =
                rollbackErr ? rollbackErr : sqlite3_errmsg(db);
            errorMsg += string(" Rollback failed: ") +
                        rollbackError;
            const char* databaseFilename = sqlite3_db_filename(db, "main");
            string filename = databaseFilename ? databaseFilename : "";
            int closeRc = sqlite3_close_v2(db);
            db = nullptr;
            if (closeRc != SQLITE_OK) {
                errorMsg += string(" Failed to close uncertain database connection: ") +
                            sqlite3_errstr(closeRc);
            } else if (filename.empty()) {
                errorMsg += " Database connection was discarded; reopen it before further use.";
            } else if (open(filename)) {
                errorMsg += " Database connection was reopened after discarding the failed transaction.";
            } else {
                errorMsg += " Database connection recovery failed; reopen it before further use.";
            }
        }
        sqlite3_free(rollbackErr);
    };

    if (supplierId > 0) {
        const string checkSupplier =
            "SELECT 1 FROM suppliers WHERE supplier_id = ?;";
        sqlite3_stmt* supplierStmt = nullptr;
        rc = sqlite3_prepare_v2(
            db, checkSupplier.c_str(), -1, &supplierStmt, nullptr
        );
        if (rc != SQLITE_OK) {
            rollbackWithError(
                string("Failed to prepare supplier query: ") + sqlite3_errmsg(db)
            );
            return false;
        }

        rc = sqlite3_bind_int(supplierStmt, 1, supplierId);
        if (rc != SQLITE_OK) {
            string operationError =
                string("Failed to bind supplier query: ") + sqlite3_errmsg(db);
            sqlite3_finalize(supplierStmt);
            rollbackWithError(operationError);
            return false;
        }

        rc = sqlite3_step(supplierStmt);
        int supplierFinalizeRc = sqlite3_finalize(supplierStmt);
        if (rc != SQLITE_ROW && rc != SQLITE_DONE) {
            rollbackWithError(
                string("Failed to execute supplier query: ") + sqlite3_errmsg(db)
            );
            return false;
        }
        if (supplierFinalizeRc != SQLITE_OK) {
            rollbackWithError(
                string("Failed to finalize supplier query: ") + sqlite3_errmsg(db)
            );
            return false;
        }
        if (rc == SQLITE_DONE) {
            rollbackWithError("Invalid Supplier ID: Supplier does not exist.");
            return false;
        }
    }

    const string checkProduct =
        "SELECT 1 FROM products WHERE product_id = ?;";
    sqlite3_stmt* productStmt = nullptr;
    rc = sqlite3_prepare_v2(
        db, checkProduct.c_str(), -1, &productStmt, nullptr
    );
    if (rc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to prepare product query: ") + sqlite3_errmsg(db)
        );
        return false;
    }

    rc = sqlite3_bind_int(productStmt, 1, productId);
    if (rc != SQLITE_OK) {
        string operationError =
            string("Failed to bind product query: ") + sqlite3_errmsg(db);
        sqlite3_finalize(productStmt);
        rollbackWithError(operationError);
        return false;
    }

    rc = sqlite3_step(productStmt);
    int productFinalizeRc = sqlite3_finalize(productStmt);
    if (rc != SQLITE_ROW && rc != SQLITE_DONE) {
        rollbackWithError(
            string("Failed to execute product query: ") + sqlite3_errmsg(db)
        );
        return false;
    }
    if (productFinalizeRc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to finalize product query: ") + sqlite3_errmsg(db)
        );
        return false;
    }
    if (rc == SQLITE_DONE) {
        rollbackWithError("Restock failed: Product ID does not exist.");
        return false;
    }

    const string sqlPurchase =
        "INSERT INTO purchases "
        "(product_id, supplier_id, quantity, purchase_price, total_cost) "
        "VALUES (?, ?, ?, ?, ?);";

    sqlite3_stmt* purchaseStmt = nullptr;
    rc = sqlite3_prepare_v2(
        db, sqlPurchase.c_str(), -1, &purchaseStmt, nullptr
    );
    if (rc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to prepare purchase insert: ") + sqlite3_errmsg(db)
        );
        return false;
    }

    rc = sqlite3_bind_int(purchaseStmt, 1, productId);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(purchaseStmt, 2, supplierId);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(purchaseStmt, 3, quantity);
    if (rc == SQLITE_OK) rc = sqlite3_bind_double(purchaseStmt, 4, purchasePrice);
    if (rc == SQLITE_OK) rc = sqlite3_bind_double(purchaseStmt, 5, totalCost);
    if (rc != SQLITE_OK) {
        string operationError =
            string("Failed to bind purchase insert: ") + sqlite3_errmsg(db);
        sqlite3_finalize(purchaseStmt);
        rollbackWithError(operationError);
        return false;
    }

    rc = sqlite3_step(purchaseStmt);
    int purchaseFinalizeRc = sqlite3_finalize(purchaseStmt);
    if (rc != SQLITE_DONE) {
        rollbackWithError(
            string("Failed to execute purchase insert: ") + sqlite3_errmsg(db)
        );
        return false;
    }
    if (purchaseFinalizeRc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to finalize purchase insert: ") + sqlite3_errmsg(db)
        );
        return false;
    }

    const string sqlUpdate =
        "UPDATE products SET stock_quantity = stock_quantity + ?, "
        "purchase_price = ?, supplier_id = ? WHERE product_id = ?;";

    sqlite3_stmt* updateStmt = nullptr;
    rc = sqlite3_prepare_v2(
        db, sqlUpdate.c_str(), -1, &updateStmt, nullptr
    );
    if (rc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to prepare stock update: ") + sqlite3_errmsg(db)
        );
        return false;
    }

    rc = sqlite3_bind_int(updateStmt, 1, quantity);
    if (rc == SQLITE_OK) rc = sqlite3_bind_double(updateStmt, 2, purchasePrice);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(updateStmt, 3, supplierId);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(updateStmt, 4, productId);
    if (rc != SQLITE_OK) {
        string operationError =
            string("Failed to bind stock update: ") + sqlite3_errmsg(db);
        sqlite3_finalize(updateStmt);
        rollbackWithError(operationError);
        return false;
    }

    rc = sqlite3_step(updateStmt);
    int updateFinalizeRc = sqlite3_finalize(updateStmt);
    if (rc != SQLITE_DONE) {
        rollbackWithError(
            string("Failed to execute stock update: ") + sqlite3_errmsg(db)
        );
        return false;
    }
    if (updateFinalizeRc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to finalize stock update: ") + sqlite3_errmsg(db)
        );
        return false;
    }

    if (sqlite3_changes(db) != 1) {
        rollbackWithError(
            "Restock failed: Stock update did not affect exactly one product."
        );
        return false;
    }

    errMsg = nullptr;
    rc = sqlite3_exec(db, "COMMIT;", nullptr, nullptr, &errMsg);
    if (rc != SQLITE_OK) {
        string commitError = string("Commit Failed: ") +
                             (errMsg ? errMsg : sqlite3_errmsg(db));
        sqlite3_free(errMsg);
        rollbackWithError(commitError);
        return false;
    }

    sqlite3_free(errMsg);
    return true;
}

bool InventoryService::viewPurchaseHistory() {
    if (!db) {
        return false;
    }

    string sql =
        "SELECT p.purchase_id, pr.product_name, s.supplier_name, "
        "p.quantity, p.purchase_price, p.total_cost, p.timestamp "
        "FROM purchases p "
        "LEFT JOIN products pr ON p.product_id = pr.product_id "
        "LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    cout << "\n--- PURCHASE / RESTOCK HISTORY ---\n";

    bool found = false;

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        found = true;

        const char* prodName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        const char* supName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2));

        const char* timeTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6));

        cout << "Purchase ID: " << sqlite3_column_int(stmt, 0)
             << " | Product: " << (prodName ? prodName : "N/A")
             << " | Supplier: " << (supName ? supName : "N/A")
             << " | Qty: " << sqlite3_column_int(stmt, 3)
             << " | Unit Price: $" << sqlite3_column_double(stmt, 4)
             << " | Total: $" << sqlite3_column_double(stmt, 5)
             << " | Time: " << (timeTxt ? timeTxt : "N/A") << endl;
    }

    if (!found) {
        cout << "No purchase history recorded.\n";
    }

    cout << "--------------------------------\n";

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::getPurchasesByProductId(
    int productId,
    vector<Purchase>& purchases
) {
    if (!db) {
        purchases.clear();
        return false;
    }

    string sql =
        "SELECT p.purchase_id, p.product_id, p.supplier_id, p.quantity, "
        "p.purchase_price, p.total_cost, p.timestamp, "
        "pr.product_name, s.supplier_name "
        "FROM purchases p "
        "LEFT JOIN products pr ON p.product_id = pr.product_id "
        "LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id "
        "WHERE p.product_id = ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    sqlite3_bind_int(stmt, 1, productId);

    purchases.clear();

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Purchase pc;

        pc.purchaseId = sqlite3_column_int(stmt, 0);
        pc.productId = sqlite3_column_int(stmt, 1);
        pc.supplierId = sqlite3_column_int(stmt, 2);
        pc.quantity = sqlite3_column_int(stmt, 3);
        pc.purchasePrice = sqlite3_column_double(stmt, 4);
        pc.totalCost = sqlite3_column_double(stmt, 5);

        const char* timeTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6));

        const char* prodName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7));

        const char* supName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8));

        pc.timestamp = timeTxt ? timeTxt : "";
        pc.productName = prodName ? prodName : "";
        pc.supplierName = supName ? supName : "";

        purchases.push_back(pc);
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::getPurchasesBySupplierId(
    int supplierId,
    vector<Purchase>& purchases
) {
    if (!db) {
        purchases.clear();
        return false;
    }

    string sql =
        "SELECT p.purchase_id, p.product_id, p.supplier_id, p.quantity, "
        "p.purchase_price, p.total_cost, p.timestamp, "
        "pr.product_name, s.supplier_name "
        "FROM purchases p "
        "LEFT JOIN products pr ON p.product_id = pr.product_id "
        "LEFT JOIN suppliers s ON p.supplier_id = s.supplier_id "
        "WHERE p.supplier_id = ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    sqlite3_bind_int(stmt, 1, supplierId);

    purchases.clear();

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Purchase pc;

        pc.purchaseId = sqlite3_column_int(stmt, 0);
        pc.productId = sqlite3_column_int(stmt, 1);
        pc.supplierId = sqlite3_column_int(stmt, 2);
        pc.quantity = sqlite3_column_int(stmt, 3);
        pc.purchasePrice = sqlite3_column_double(stmt, 4);
        pc.totalCost = sqlite3_column_double(stmt, 5);

        const char* timeTxt =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 6));

        const char* prodName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 7));

        const char* supName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 8));

        pc.timestamp = timeTxt ? timeTxt : "";
        pc.productName = prodName ? prodName : "";
        pc.supplierName = supName ? supName : "";

        purchases.push_back(pc);
    }

    sqlite3_finalize(stmt);
    return true;
}

// ==================== INVENTORY REPORTS ====================

bool InventoryService::getInventorySummary() {
    InventorySummary summary;
    return getInventorySummary(summary);
}

bool InventoryService::getInventorySummary(InventorySummary& summary) {
    if (!db) {
        return false;
    }

    string sql =
        "SELECT COUNT(*), SUM(stock_quantity), "
        "SUM(stock_quantity * purchase_price), "
        "SUM(stock_quantity * selling_price), "
        "SUM(CASE WHEN stock_quantity <= threshold "
        "AND stock_quantity > 0 THEN 1 ELSE 0 END), "
        "SUM(CASE WHEN stock_quantity = 0 THEN 1 ELSE 0 END) "
        "FROM products;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    bool success = false;

    if (sqlite3_step(stmt) == SQLITE_ROW) {
        summary.totalProducts = sqlite3_column_int(stmt, 0);
        summary.totalItems = sqlite3_column_int(stmt, 1);
        summary.totalPurchaseValue = sqlite3_column_double(stmt, 2);
        summary.totalRetailValue = sqlite3_column_double(stmt, 3);
        summary.lowStockCount = sqlite3_column_int(stmt, 4);
        summary.outOfStockCount = sqlite3_column_int(stmt, 5);

        success = true;

        cout << "\n--- INVENTORY SUMMARY REPORT ---\n";
        cout << "Total Unique Products: " << summary.totalProducts << endl;
        cout << "Total Stock Items: " << summary.totalItems << endl;
        cout << "Total Investment Value: $" << summary.totalPurchaseValue << endl;
        cout << "Total Potential Retail Value: $" << summary.totalRetailValue << endl;
        cout << "Low Stock Items: " << summary.lowStockCount << endl;
        cout << "Out of Stock Items: " << summary.outOfStockCount << endl;
        cout << "--------------------------------\n";
    }

    sqlite3_finalize(stmt);
    return success;
}

bool InventoryService::filterStock(int maxStock, bool lowStockOnly) {
    if (!db) {
        return false;
    }

    string sql = lowStockOnly
        ? "SELECT product_id, product_name, stock_quantity, threshold "
          "FROM products WHERE stock_quantity <= threshold;"
        : "SELECT product_id, product_name, stock_quantity, threshold "
          "FROM products WHERE stock_quantity <= ?;";

    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        return false;
    }

    if (!lowStockOnly) {
        sqlite3_bind_int(stmt, 1, maxStock);
    }

    cout << "\n--- STOCK FILTER REPORT ---\n";

    bool found = false;

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        found = true;

        const char* pName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        cout << "ID: " << sqlite3_column_int(stmt, 0)
             << " | Name: " << (pName ? pName : "N/A")
             << " | Stock: " << sqlite3_column_int(stmt, 2)
             << " | Threshold: " << sqlite3_column_int(stmt, 3) << endl;
    }

    if (!found) {
        cout << "No products match stock filter criteria.\n";
    }

    cout << "---------------------------\n";

    sqlite3_finalize(stmt);
    return true;
}
