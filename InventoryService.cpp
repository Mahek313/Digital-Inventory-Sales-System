
#include "InventoryService.h"
#include <iostream>
#include <cmath>
#include <climits>
#include <cstdlib>

using namespace std;

namespace {

bool handleBindFailure(
    sqlite3* db,
    sqlite3_stmt* stmt,
    int bindRc,
    const string& operation,
    string* errorMsg = nullptr
) {
    if (bindRc == SQLITE_OK) {
        return false;
    }

    string error = operation + ": " + sqlite3_errmsg(db);
    int finalizeRc = sqlite3_finalize(stmt);
    if (finalizeRc != SQLITE_OK) {
        error += string("; statement finalization failed: ") +
                 sqlite3_errmsg(db);
    }

    if (errorMsg) {
        *errorMsg = error;
    } else {
        cerr << "[SQL Error] " << error << endl;
    }
    return true;
}

bool handleFinalizeFailure(
    sqlite3* db,
    sqlite3_stmt* stmt,
    const string& operation,
    string* errorMsg = nullptr
) {
    int finalizeRc = sqlite3_finalize(stmt);
    if (finalizeRc == SQLITE_OK) {
        return false;
    }

    string error = operation + ": " + sqlite3_errmsg(db);
    if (errorMsg) {
        *errorMsg = error;
    } else {
        cerr << "[SQL Error] " << error << endl;
    }
    return true;
}

bool finishReadStatement(
    sqlite3* db,
    sqlite3_stmt* stmt,
    int stepRc,
    const string& operation
) {
    string stepError;
    if (stepRc != SQLITE_DONE) {
        stepError = sqlite3_errmsg(db);
    }

    int finalizeRc = sqlite3_finalize(stmt);
    if (stepRc != SQLITE_DONE) {
        cerr << "[SQL Error] " << operation << " failed: "
             << stepError << endl;
        if (finalizeRc != SQLITE_OK) {
            cerr << "[SQL Error] " << operation
                 << " statement finalization failed: "
                 << sqlite3_errmsg(db) << endl;
        }
        return false;
    }

    if (finalizeRc != SQLITE_OK) {
        cerr << "[SQL Error] " << operation
             << " statement finalization failed: "
             << sqlite3_errmsg(db) << endl;
        return false;
    }

    return true;
}

}

InventoryService::InventoryService() : db(nullptr) {
    if (!open("inventory.db")) {
        cerr << "[Fatal Error] Failed to initialize database and migration layer. Exiting.\n";
        exit(1);
    }
}

InventoryService::~InventoryService() {
    if (db) {
        int closeRc = sqlite3_close_v2(db);
        if (closeRc != SQLITE_OK) {
            cerr << "[SQL Error] Failed to close inventory database: "
                 << sqlite3_errstr(closeRc) << endl;
        }
        db = nullptr;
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
        if (foreignKeysStmt) {
            int finalizeRc = sqlite3_finalize(foreignKeysStmt);
            if (finalizeRc != SQLITE_OK) {
                error += string("; statement finalization failed: ") +
                         sqlite3_errmsg(db);
            }
        }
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
    const string& columnName,
    bool& exists,
    string& errorMsg
) {
    errorMsg.clear();
    string query = "PRAGMA table_info(" + tableName + ");";
    sqlite3_stmt* stmt = nullptr;
    exists = false;

    int rc = sqlite3_prepare_v2(db, query.c_str(), -1, &stmt, nullptr);
    if (rc != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        if (stmt) {
            int finalizeRc = sqlite3_finalize(stmt);
            if (finalizeRc != SQLITE_OK) {
                errorMsg += string("; statement finalization failed: ") +
                            sqlite3_errmsg(db);
            }
        }
        return false;
    }

    while ((rc = sqlite3_step(stmt)) == SQLITE_ROW) {
        const char* colName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        if (colName && columnName == colName) {
            exists = true;
        }
    }

    if (rc != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        int finalizeRc = sqlite3_finalize(stmt);
        if (finalizeRc != SQLITE_OK) {
            errorMsg += string("; statement finalization failed: ") +
                        sqlite3_errmsg(db);
        }
        return false;
    }

    int finalizeRc = sqlite3_finalize(stmt);
    if (finalizeRc != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    return true;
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
    char* beginError = nullptr;
    int rc = sqlite3_exec(db, "BEGIN IMMEDIATE;", nullptr, nullptr, &beginError);
    if (rc != SQLITE_OK) {
        cerr << "[Migration Error] Failed to begin migration transaction: "
             << (beginError ? beginError : sqlite3_errmsg(db)) << endl;
        sqlite3_free(beginError);
        return false;
    }

    auto rollbackMigration = [&]() {
        char* rollbackError = nullptr;
        int rollbackRc =
            sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, &rollbackError);
        if (rollbackRc != SQLITE_OK) {
            cerr << "[Migration Error] Failed to roll back migration: "
                 << (rollbackError ? rollbackError : sqlite3_errmsg(db))
                 << endl;
        }
        sqlite3_free(rollbackError);
        return false;
    };

    bool migrationSucceeded = [&]() {
        string err;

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
            cerr << "[Migration Error] Table creation failed: " << err << endl;
            return false;
        }

        auto inspectColumn = [&](const string& table, const string& column,
                                 bool& exists) {
            if (!columnExists(table, column, exists, err)) {
                cerr << "[Migration Error] Failed to inspect " << table << "."
                     << column << ": " << err << endl;
                return false;
            }
            return true;
        };

        bool hasDescription = false;
        bool hasLowStockThreshold = false;
        bool hasNotes = false;
        bool hasThreshold = false;
        bool hasPurchasePrice = false;
        bool hasSellingPrice = false;
        bool hasStockQuantity = false;
        bool hasCategoryId = false;
        bool hasProductSupplierId = false;
        bool hasReorderQuantity = false;
        bool hasCreatedAt = false;
        bool hasUpdatedAt = false;
        bool hasTotalAmount = false;
        bool hasPurchaseDate = false;
        bool hasPurchaseSupplierId = false;
        bool hasTotalCost = false;
        bool hasTimestamp = false;
        bool hasPurchaseNotes = false;
        bool hasSupplierPhone = false;
        bool hasSupplierEmail = false;
        bool hasSupplierAddress = false;

        if (!inspectColumn("products", "description", hasDescription) ||
            !inspectColumn("products", "low_stock_threshold", hasLowStockThreshold) ||
            !inspectColumn("products", "notes", hasNotes) ||
            !inspectColumn("products", "threshold", hasThreshold) ||
            !inspectColumn("products", "purchase_price", hasPurchasePrice) ||
            !inspectColumn("products", "selling_price", hasSellingPrice) ||
            !inspectColumn("products", "stock_quantity", hasStockQuantity) ||
            !inspectColumn("products", "category_id", hasCategoryId) ||
            !inspectColumn("products", "supplier_id", hasProductSupplierId) ||
            !inspectColumn("products", "reorder_quantity", hasReorderQuantity) ||
            !inspectColumn("products", "created_at", hasCreatedAt) ||
            !inspectColumn("products", "updated_at", hasUpdatedAt) ||
            !inspectColumn("purchases", "total_amount", hasTotalAmount) ||
            !inspectColumn("purchases", "purchase_date", hasPurchaseDate) ||
            !inspectColumn("purchases", "supplier_id", hasPurchaseSupplierId) ||
            !inspectColumn("purchases", "total_cost", hasTotalCost) ||
            !inspectColumn("purchases", "timestamp", hasTimestamp) ||
            !inspectColumn("purchases", "notes", hasPurchaseNotes) ||
            !inspectColumn("suppliers", "phone", hasSupplierPhone) ||
            !inspectColumn("suppliers", "email", hasSupplierEmail) ||
            !inspectColumn("suppliers", "address", hasSupplierAddress)) {
            return false;
        }

        bool needsNotes = !hasNotes;
        bool needsThreshold = !hasThreshold;
        bool needsTotalCost = !hasTotalCost;
        bool needsTimestamp = !hasTimestamp;

        if ((!hasPurchasePrice &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN purchase_price REAL DEFAULT 0.0;",
                 err)) ||
            (!hasSellingPrice &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN selling_price REAL DEFAULT 0.0;",
                 err)) ||
            (!hasStockQuantity &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN stock_quantity INTEGER DEFAULT 0;",
                 err)) ||
            (!hasCategoryId &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN category_id INTEGER DEFAULT 0;",
                 err)) ||
            (!hasProductSupplierId &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN supplier_id INTEGER DEFAULT 0;",
                 err)) ||
            (needsThreshold &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN threshold INTEGER DEFAULT 5;",
                 err)) ||
            (!hasReorderQuantity &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN reorder_quantity INTEGER DEFAULT 10;",
                 err)) ||
            (needsNotes &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN notes TEXT;",
                 err))) {
            cerr << "[Migration Error] Product schema update failed: "
                 << err << endl;
            return false;
        }

        if (needsNotes && hasDescription &&
            !executeMigrationStep(
                "UPDATE products SET notes = description;",
                err)) {
            cerr << "[Migration Error] Product notes backfill failed: "
                 << err << endl;
            return false;
        }

        if (needsThreshold && hasLowStockThreshold &&
            !executeMigrationStep(
                "UPDATE products SET threshold = low_stock_threshold;",
                err)) {
            cerr << "[Migration Error] Product threshold backfill failed: "
                 << err << endl;
            return false;
        }

        if ((!hasCreatedAt &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN created_at TEXT;",
                 err)) ||
            (!hasUpdatedAt &&
             !executeMigrationStep(
                 "ALTER TABLE products ADD COLUMN updated_at TEXT;",
                 err))) {
            cerr << "[Migration Error] Product timestamp schema update failed: "
                 << err << endl;
            return false;
        }

        if ((!hasPurchaseSupplierId &&
             !executeMigrationStep(
                 "ALTER TABLE purchases ADD COLUMN supplier_id INTEGER DEFAULT 0;",
                 err)) ||
            (needsTotalCost &&
             !executeMigrationStep(
                 "ALTER TABLE purchases ADD COLUMN total_cost REAL DEFAULT 0.0;",
                 err)) ||
            (needsTimestamp &&
             !executeMigrationStep(
                 "ALTER TABLE purchases ADD COLUMN timestamp DATETIME;",
                 err)) ||
            (!hasPurchaseNotes &&
             !executeMigrationStep(
                 "ALTER TABLE purchases ADD COLUMN notes TEXT;",
                 err))) {
            cerr << "[Migration Error] Purchase schema update failed: "
                 << err << endl;
            return false;
        }

        if (needsTotalCost && hasTotalAmount &&
            !executeMigrationStep(
                "UPDATE purchases SET total_cost = total_amount;",
                err)) {
            cerr << "[Migration Error] Purchase total backfill failed: "
                 << err << endl;
            return false;
        }

        if (needsTimestamp && hasPurchaseDate &&
            !executeMigrationStep(
                "UPDATE purchases SET timestamp = purchase_date;",
                err)) {
            cerr << "[Migration Error] Purchase timestamp backfill failed: "
                 << err << endl;
            return false;
        }

        if ((!hasSupplierPhone &&
             !executeMigrationStep(
                 "ALTER TABLE suppliers ADD COLUMN phone TEXT;",
                 err)) ||
            (!hasSupplierEmail &&
             !executeMigrationStep(
                 "ALTER TABLE suppliers ADD COLUMN email TEXT;",
                 err)) ||
            (!hasSupplierAddress &&
             !executeMigrationStep(
                 "ALTER TABLE suppliers ADD COLUMN address TEXT;",
                 err))) {
            cerr << "[Migration Error] Supplier schema update failed: "
                 << err << endl;
            return false;
        }

        return true;
    }();

    if (!migrationSucceeded) {
        return rollbackMigration();
    }

    char* commitError = nullptr;
    rc = sqlite3_exec(db, "COMMIT;", nullptr, nullptr, &commitError);
    if (rc != SQLITE_OK) {
        cerr << "[Migration Error] Failed to commit schema migration: "
             << (commitError ? commitError : sqlite3_errmsg(db)) << endl;
        sqlite3_free(commitError);
        return rollbackMigration();
    }
    sqlite3_free(commitError);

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

    int bindRc = sqlite3_bind_text(
        stmt, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT
    );
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_double(stmt, 2, product.purchasePrice);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_double(stmt, 3, product.sellingPrice);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 4, product.stockQuantity);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 5, product.categoryId);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 6, product.supplierId);
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_int(
            stmt, 7, product.threshold > 0 ? product.threshold : 5
        );
    }
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_int(
            stmt, 8, product.reorderQuantity > 0 ? product.reorderQuantity : 10
        );
    }
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(
            stmt, 9, product.notes.c_str(), -1, SQLITE_TRANSIENT
        );
    }
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind product insert", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        handleFinalizeFailure(db, stmt, "Failed to finalize product insert", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize product insert", &errorMsg)) {
        return false;
    }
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

    int bindRc = sqlite3_bind_text(
        stmt, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT
    );
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_double(stmt, 2, product.purchasePrice);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_double(stmt, 3, product.sellingPrice);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 4, product.stockQuantity);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 5, product.categoryId);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 6, product.supplierId);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 7, product.threshold);
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 8, product.reorderQuantity);
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(
            stmt, 9, product.notes.c_str(), -1, SQLITE_TRANSIENT
        );
    }
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 10, productId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind product update", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize product update", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Product ID not found for update.";
        handleFinalizeFailure(db, stmt, "Failed to finalize product update", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize product update", &errorMsg)) {
        return false;
    }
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

    int bindRc = sqlite3_bind_int(stmt, 1, productId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind product deletion", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize product deletion", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Product ID not found for deletion.";
        handleFinalizeFailure(db, stmt, "Failed to finalize product deletion", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize product deletion", &errorMsg)) {
        return false;
    }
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

    results.clear();
    int bindRc = sqlite3_bind_text(
        stmt, 1, searchPattern.c_str(), -1, SQLITE_TRANSIENT
    );
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind product search")) {
        return false;
    }

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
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

    if (!finishReadStatement(db, stmt, stepRc, "Product search")) {
        results.clear();
        return false;
    }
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

    int bindRc = sqlite3_bind_int(stmt, 1, productId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind product lookup")) {
        return false;
    }

    bool found = false;

    int stepRc = sqlite3_step(stmt);
    if (stepRc == SQLITE_ROW) {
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

    if (stepRc != SQLITE_ROW && stepRc != SQLITE_DONE) {
        finishReadStatement(db, stmt, stepRc, "Product lookup");
        return false;
    }
    if (handleFinalizeFailure(db, stmt, "Failed to finalize product lookup")) {
        return false;
    }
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

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
        found = true;

        const char* pName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        cout << "ID: " << sqlite3_column_int(stmt, 0)
             << " | Name: " << (pName ? pName : "N/A")
             << " | Buy: $" << sqlite3_column_double(stmt, 2)
             << " | Sell: $" << sqlite3_column_double(stmt, 3)
             << " | Stock: " << sqlite3_column_int(stmt, 4) << endl;
    }

    if (!finishReadStatement(db, stmt, stepRc, "Inventory listing")) {
        return false;
    }

    if (!found) {
        cout << "No products found in inventory.\n";
    }

    cout << "-------------------------\n";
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

    int bindRc = sqlite3_bind_text(
        stmt, 1, categoryName.c_str(), -1, SQLITE_TRANSIENT
    );
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind category insert", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize category insert", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize category insert", &errorMsg)) {
        return false;
    }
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

    int bindRc = sqlite3_bind_text(
        stmt, 1, newCategoryName.c_str(), -1, SQLITE_TRANSIENT
    );
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 2, categoryId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind category update", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize category update", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Category ID not found.";
        handleFinalizeFailure(db, stmt, "Failed to finalize category update", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize category update", &errorMsg)) {
        return false;
    }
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

    int bindRc = sqlite3_bind_int(stmt, 1, categoryId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind category deletion", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize category deletion", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Category ID not found.";
        handleFinalizeFailure(db, stmt, "Failed to finalize category deletion", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize category deletion", &errorMsg)) {
        return false;
    }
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

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
        Category c;

        c.categoryId = sqlite3_column_int(stmt, 0);

        const char* cName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        c.categoryName = cName ? cName : "";
        categories.push_back(c);
    }

    if (!finishReadStatement(db, stmt, stepRc, "Category listing")) {
        categories.clear();
        return false;
    }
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

    int bindRc = sqlite3_bind_text(
        stmt, 1, supplierName.c_str(), -1, SQLITE_TRANSIENT
    );
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(stmt, 2, phone.c_str(), -1, SQLITE_TRANSIENT);
    }
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(stmt, 3, email.c_str(), -1, SQLITE_TRANSIENT);
    }
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(stmt, 4, address.c_str(), -1, SQLITE_TRANSIENT);
    }
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind supplier insert", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize supplier insert", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize supplier insert", &errorMsg)) {
        return false;
    }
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

    int bindRc = sqlite3_bind_text(
        stmt, 1, supplier.supplierName.c_str(), -1, SQLITE_TRANSIENT
    );
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(stmt, 2, supplier.phone.c_str(), -1, SQLITE_TRANSIENT);
    }
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(stmt, 3, supplier.email.c_str(), -1, SQLITE_TRANSIENT);
    }
    if (bindRc == SQLITE_OK) {
        bindRc = sqlite3_bind_text(stmt, 4, supplier.address.c_str(), -1, SQLITE_TRANSIENT);
    }
    if (bindRc == SQLITE_OK) bindRc = sqlite3_bind_int(stmt, 5, supplierId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind supplier update", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize supplier update", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Supplier ID not found.";
        handleFinalizeFailure(db, stmt, "Failed to finalize supplier update", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize supplier update", &errorMsg)) {
        return false;
    }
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

    int bindRc = sqlite3_bind_int(stmt, 1, supplierId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind supplier deletion", &errorMsg)) {
        return false;
    }

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        if (handleFinalizeFailure(db, stmt, "Failed to finalize supplier deletion", &errorMsg)) {
            return false;
        }
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Supplier ID not found.";
        handleFinalizeFailure(db, stmt, "Failed to finalize supplier deletion", &errorMsg);
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize supplier deletion", &errorMsg)) {
        return false;
    }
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

    results.clear();
    int bindRc = sqlite3_bind_text(
        stmt, 1, searchPattern.c_str(), -1, SQLITE_TRANSIENT
    );
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind supplier search")) {
        return false;
    }

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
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

    if (!finishReadStatement(db, stmt, stepRc, "Supplier search")) {
        results.clear();
        return false;
    }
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

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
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

    if (!finishReadStatement(db, stmt, stepRc, "Supplier listing")) {
        suppliers.clear();
        return false;
    }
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
    auto includeFinalizeFailure = [&](sqlite3_stmt* stmt,
                                       const string& operation,
                                       string& operationError) {
        int finalizeRc = sqlite3_finalize(stmt);
        if (finalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize ") + operation +
                              ": " + sqlite3_errstr(finalizeRc);
        }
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
            includeFinalizeFailure(supplierStmt, "supplier query", operationError);
            rollbackWithError(operationError);
            return false;
        }

        rc = sqlite3_step(supplierStmt);
        int supplierFinalizeRc = sqlite3_finalize(supplierStmt);
        if (rc != SQLITE_ROW && rc != SQLITE_DONE) {
            string operationError =
                string("Failed to execute supplier query: ") + sqlite3_errmsg(db);
            if (supplierFinalizeRc != SQLITE_OK) {
                operationError += string("; failed to finalize supplier query: ") +
                                  sqlite3_errstr(supplierFinalizeRc);
            }
            rollbackWithError(operationError);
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
        "SELECT stock_quantity FROM products WHERE product_id = ?;";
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
        includeFinalizeFailure(productStmt, "product query", operationError);
        rollbackWithError(operationError);
        return false;
    }

    rc = sqlite3_step(productStmt);
    sqlite3_int64 currentStock = 0;
    if (rc == SQLITE_ROW) {
        currentStock = sqlite3_column_int64(productStmt, 0);
    }
    int productFinalizeRc = sqlite3_finalize(productStmt);
    if (rc != SQLITE_ROW && rc != SQLITE_DONE) {
        string operationError =
            string("Failed to execute product query: ") + sqlite3_errmsg(db);
        if (productFinalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize product query: ") +
                              sqlite3_errstr(productFinalizeRc);
        }
        rollbackWithError(operationError);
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
    if (currentStock < 0 ||
        currentStock > INT_MAX ||
        static_cast<sqlite3_int64>(quantity) >
            static_cast<sqlite3_int64>(INT_MAX) - currentStock) {
        rollbackWithError(
            "Restock failed: resulting stock exceeds the supported integer range."
        );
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
        includeFinalizeFailure(purchaseStmt, "purchase insert", operationError);
        rollbackWithError(operationError);
        return false;
    }

    rc = sqlite3_step(purchaseStmt);
    int purchaseFinalizeRc = sqlite3_finalize(purchaseStmt);
    if (rc != SQLITE_DONE) {
        string operationError =
            string("Failed to execute purchase insert: ") + sqlite3_errmsg(db);
        if (purchaseFinalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize purchase insert: ") +
                              sqlite3_errstr(purchaseFinalizeRc);
        }
        rollbackWithError(operationError);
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
        "purchase_price = ?, supplier_id = ? WHERE product_id = ? "
        "AND stock_quantity <= ?;";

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
    if (rc == SQLITE_OK) {
        rc = sqlite3_bind_int(updateStmt, 5, INT_MAX - quantity);
    }
    if (rc != SQLITE_OK) {
        string operationError =
            string("Failed to bind stock update: ") + sqlite3_errmsg(db);
        includeFinalizeFailure(updateStmt, "stock update", operationError);
        rollbackWithError(operationError);
        return false;
    }

    rc = sqlite3_step(updateStmt);
    int updateFinalizeRc = sqlite3_finalize(updateStmt);
    if (rc != SQLITE_DONE) {
        string operationError =
            string("Failed to execute stock update: ") + sqlite3_errmsg(db);
        if (updateFinalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize stock update: ") +
                              sqlite3_errstr(updateFinalizeRc);
        }
        rollbackWithError(operationError);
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

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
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

    if (!finishReadStatement(db, stmt, stepRc, "Purchase history")) {
        return false;
    }

    if (!found) {
        cout << "No purchase history recorded.\n";
    }

    cout << "--------------------------------\n";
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

    int bindRc = sqlite3_bind_int(stmt, 1, productId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind product purchase lookup")) {
        purchases.clear();
        return false;
    }

    purchases.clear();

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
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

    if (!finishReadStatement(db, stmt, stepRc, "Product purchase lookup")) {
        purchases.clear();
        return false;
    }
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

    int bindRc = sqlite3_bind_int(stmt, 1, supplierId);
    if (handleBindFailure(db, stmt, bindRc, "Failed to bind supplier purchase lookup")) {
        purchases.clear();
        return false;
    }

    purchases.clear();

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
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

    if (!finishReadStatement(db, stmt, stepRc, "Supplier purchase lookup")) {
        purchases.clear();
        return false;
    }
    return true;
}

// ==================== INVENTORY REPORTS ====================

bool InventoryService::getInventorySummary() {
    InventorySummary summary;
    return getInventorySummary(summary);
}

bool InventoryService::getInventorySummary(InventorySummary& summary) {
    if (!db) {
        cerr << "[SQL Error] Cannot calculate inventory summary: database is not open."
             << endl;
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

    sqlite3_stmt* stmt = nullptr;
    int rc = sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr);
    if (rc != SQLITE_OK) {
        cerr << "[SQL Error] Failed to prepare inventory summary: "
             << sqlite3_errmsg(db) << endl;
        if (stmt) {
            int finalizeRc = sqlite3_finalize(stmt);
            if (finalizeRc != SQLITE_OK) {
                cerr << "[SQL Error] Failed to finalize inventory summary: "
                     << sqlite3_errmsg(db) << endl;
            }
        }
        return false;
    }

    rc = sqlite3_step(stmt);
    if (rc != SQLITE_ROW) {
        if (rc == SQLITE_DONE) {
            cerr << "[SQL Error] Inventory summary query returned no aggregate row."
                 << endl;
            handleFinalizeFailure(db, stmt, "Failed to finalize inventory summary");
        } else {
            finishReadStatement(db, stmt, rc, "Inventory summary");
        }
        return false;
    }

    sqlite3_int64 totalProducts = 0;
    sqlite3_int64 totalItems = 0;
    sqlite3_int64 lowStockCount = 0;
    sqlite3_int64 outOfStockCount = 0;
    double totalPurchaseValue = 0.0;
    double totalRetailValue = 0.0;
    string aggregateError;

    auto readCountAggregate = [&](int column, sqlite3_int64& value,
                                  bool allowNull) {
        int type = sqlite3_column_type(stmt, column);
        if (type == SQLITE_NULL) {
            if (allowNull) {
                value = 0;
                return true;
            }
            aggregateError = "An inventory count aggregate was NULL.";
            return false;
        }
        if (type != SQLITE_INTEGER) {
            aggregateError = "An inventory count aggregate was not an integer.";
            return false;
        }
        value = sqlite3_column_int64(stmt, column);
        if (value < 0 || value > INT_MAX) {
            aggregateError = "An inventory count aggregate exceeds the supported range.";
            return false;
        }
        return true;
    };

    auto readStockAggregate = [&](sqlite3_int64& value) {
        int type = sqlite3_column_type(stmt, 1);
        if (type == SQLITE_NULL) {
            value = 0;
            return true;
        }
        if (type == SQLITE_INTEGER) {
            value = sqlite3_column_int64(stmt, 1);
            if (value >= 0 && value <= INT_MAX) {
                return true;
            }
        } else if (type == SQLITE_FLOAT) {
            double stockValue = sqlite3_column_double(stmt, 1);
            if (std::isfinite(stockValue) &&
                std::floor(stockValue) == stockValue &&
                stockValue >= 0.0 &&
                stockValue <= static_cast<double>(INT_MAX)) {
                value = static_cast<sqlite3_int64>(stockValue);
                return true;
            }
        }
        aggregateError =
            "The total stock is invalid or exceeds the supported integer range.";
        return false;
    };

    auto readMoneyAggregate = [&](int column, double& value) {
        int type = sqlite3_column_type(stmt, column);
        if (type == SQLITE_NULL) {
            value = 0.0;
            return true;
        }
        if (type != SQLITE_INTEGER && type != SQLITE_FLOAT) {
            aggregateError = "An inventory monetary aggregate was not numeric.";
            return false;
        }
        value = sqlite3_column_double(stmt, column);
        if (!std::isfinite(value)) {
            aggregateError =
                "An inventory monetary aggregate is outside the finite numeric range.";
            return false;
        }
        return true;
    };

    bool aggregatesValid =
        readCountAggregate(0, totalProducts, false) &&
        readStockAggregate(totalItems) &&
        readMoneyAggregate(2, totalPurchaseValue) &&
        readMoneyAggregate(3, totalRetailValue) &&
        readCountAggregate(4, lowStockCount, true) &&
        readCountAggregate(5, outOfStockCount, true);

    rc = sqlite3_step(stmt);
    if (rc != SQLITE_DONE) {
        finishReadStatement(db, stmt, rc, "Inventory summary");
        return false;
    }

    if (handleFinalizeFailure(db, stmt, "Failed to finalize inventory summary")) {
        return false;
    }

    if (!aggregatesValid) {
        cerr << "[SQL Error] Failed to calculate inventory summary: "
             << aggregateError << endl;
        return false;
    }

    InventorySummary calculatedSummary;
    calculatedSummary.totalProducts = static_cast<int>(totalProducts);
    calculatedSummary.totalItems = static_cast<int>(totalItems);
    calculatedSummary.totalPurchaseValue = totalPurchaseValue;
    calculatedSummary.totalRetailValue = totalRetailValue;
    calculatedSummary.lowStockCount = static_cast<int>(lowStockCount);
    calculatedSummary.outOfStockCount = static_cast<int>(outOfStockCount);
    summary = calculatedSummary;

    cout << "\n--- INVENTORY SUMMARY REPORT ---\n";
    cout << "Total Unique Products: " << summary.totalProducts << endl;
    cout << "Total Stock Items: " << summary.totalItems << endl;
    cout << "Total Investment Value: $" << summary.totalPurchaseValue << endl;
    cout << "Total Potential Retail Value: $" << summary.totalRetailValue << endl;
    cout << "Low Stock Items: " << summary.lowStockCount << endl;
    cout << "Out of Stock Items: " << summary.outOfStockCount << endl;
    cout << "--------------------------------\n";
    return true;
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
        int bindRc = sqlite3_bind_int(stmt, 1, maxStock);
        if (handleBindFailure(db, stmt, bindRc, "Failed to bind stock filter")) {
            return false;
        }
    }

    cout << "\n--- STOCK FILTER REPORT ---\n";

    bool found = false;

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
        found = true;

        const char* pName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));

        cout << "ID: " << sqlite3_column_int(stmt, 0)
             << " | Name: " << (pName ? pName : "N/A")
             << " | Stock: " << sqlite3_column_int(stmt, 2)
             << " | Threshold: " << sqlite3_column_int(stmt, 3) << endl;
    }

    if (!finishReadStatement(db, stmt, stepRc, "Stock filter")) {
        return false;
    }

    if (!found) {
        cout << "No products match stock filter criteria.\n";
    }

    cout << "---------------------------\n";

    return true;
}
