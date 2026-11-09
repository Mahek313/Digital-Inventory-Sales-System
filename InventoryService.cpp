#include "InventoryService.h"
#include <iostream>

using namespace std;

InventoryService::InventoryService() : db(nullptr) {
    if (!initDatabase()) {
        cerr << "[Fatal Error] Database initialization failed. Exiting application.\n";
        exit(1); // Blocker 5: Abort on failure
    }
}

InventoryService::~InventoryService() {
    if (db) {
        sqlite3_close(db);
    }
}

bool InventoryService::initDatabase() {
    int rc = sqlite3_open("inventory.db", &db);
    if (rc) {
        cerr << "[SQL Error] Can't open database: " << sqlite3_errmsg(db) << endl;
        return false;
    }

    char* errMsg = nullptr;

    // Schema creation: Products, Categories, Suppliers, Purchases
    string sqlProducts = "CREATE TABLE IF NOT EXISTS products ("
                         "product_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                         "product_name TEXT NOT NULL, "
                         "purchase_price REAL NOT NULL, "
                         "selling_price REAL NOT NULL, "
                         "stock_quantity INTEGER NOT NULL);";

    string sqlCategories = "CREATE TABLE IF NOT EXISTS categories ("
                           "category_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                           "category_name TEXT NOT NULL);";

    string sqlSuppliers = "CREATE TABLE IF NOT EXISTS suppliers ("
                          "supplier_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                          "supplier_name TEXT NOT NULL, "
                          "phone TEXT, "
                          "email TEXT, "
                          "address TEXT);";

    string sqlPurchases = "CREATE TABLE IF NOT EXISTS purchases ("
                          "purchase_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                          "product_id INTEGER NOT NULL, "
                          "quantity INTEGER NOT NULL, "
                          "purchase_price REAL NOT NULL, "
                          "timestamp DATETIME DEFAULT CURRENT_TIMESTAMP, "
                          "FOREIGN KEY(product_id) REFERENCES products(product_id));";

    string fullSchema = sqlProducts + sqlCategories + sqlSuppliers + sqlPurchases;

    rc = sqlite3_exec(db, fullSchema.c_str(), 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cerr << "[SQL Error] Schema creation failed: " << errMsg << endl;
        sqlite3_free(errMsg);
        return false;
    }

    return true;
}

bool InventoryService::addProduct(const string& name, double purchasePrice, double sellingPrice, int stock) {
    string sql = "INSERT INTO products (product_name, purchase_price, selling_price, stock_quantity) VALUES (?, ?, ?, ?);";
    sqlite3_stmt* stmt;
    
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    sqlite3_bind_text(stmt, 1, name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 2, purchasePrice);
    sqlite3_bind_double(stmt, 3, sellingPrice);
    sqlite3_bind_int(stmt, 4, stock);

    bool success = (sqlite3_step(stmt) == SQLITE_DONE);
    if (success) {
        cout << "[Success] Product added successfully with ID: " << sqlite3_last_insert_rowid(db) << endl;
    } else {
        cerr << "[Error] Failed to add product: " << sqlite3_errmsg(db) << endl;
    }
    sqlite3_finalize(stmt);
    return success;
}

bool InventoryService::viewInventory() {
    string sql = "SELECT product_id, product_name, purchase_price, selling_price, stock_quantity FROM products;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    cout << "\n--- CURRENT INVENTORY ---\n";
    bool found = false;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        found = true;
        cout << "ID: " << sqlite3_column_int(stmt, 0)
             << " | Name: " << sqlite3_column_text(stmt, 1)
             << " | Buy: $" << sqlite3_column_double(stmt, 2)
             << " | Sell: $" << sqlite3_column_double(stmt, 3)
             << " | Stock: " << sqlite3_column_int(stmt, 4) << endl;
    }
    if (!found) cout << "No products found in inventory.\n";
    cout << "-------------------------\n";
    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::addCategory(const string& categoryName) {
    string sql = "INSERT INTO categories (category_name) VALUES (?);";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;
    sqlite3_bind_text(stmt, 1, categoryName.c_str(), -1, SQLITE_TRANSIENT);
    bool success = (sqlite3_step(stmt) == SQLITE_DONE);
    if (success) cout << "[Success] Category added successfully.\n";
    sqlite3_finalize(stmt);
    return success;
}

bool InventoryService::addSupplier(const string& supplierName, const string& phone, const string& email, const string& address) {
    string sql = "INSERT INTO suppliers (supplier_name, phone, email, address) VALUES (?, ?, ?, ?);";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    sqlite3_bind_text(stmt, 1, supplierName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 2, phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 3, email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(stmt, 4, address.c_str(), -1, SQLITE_TRANSIENT);

    bool success = (sqlite3_step(stmt) == SQLITE_DONE);
    if (success) cout << "[Success] Supplier added successfully.\n";
    sqlite3_finalize(stmt);
    return success;
}

bool InventoryService::restockProduct(int productId, int quantity, double purchasePrice) {
    char* errMsg = nullptr;
    sqlite3_exec(db, "BEGIN TRANSACTION;", 0, 0, &errMsg);

    // 1. Insert into purchases table
    string sqlPurchase = "INSERT INTO purchases (product_id, quantity, purchase_price) VALUES (?, ?, ?);";
    sqlite3_stmt* stmt1;
    if (sqlite3_prepare_v2(db, sqlPurchase.c_str(), -1, &stmt1, nullptr) != SQLITE_OK) {
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_bind_int(stmt1, 1, productId);
    sqlite3_bind_int(stmt1, 2, quantity);
    sqlite3_bind_double(stmt1, 3, purchasePrice);
    if (sqlite3_step(stmt1) != SQLITE_DONE) {
        sqlite3_finalize(stmt1);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_finalize(stmt1);

    // 2. Update stock in products table
    string sqlUpdate = "UPDATE products SET stock_quantity = stock_quantity + ? WHERE product_id = ?;";
    sqlite3_stmt* stmt2;
    if (sqlite3_prepare_v2(db, sqlUpdate.c_str(), -1, &stmt2, nullptr) != SQLITE_OK) {
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_bind_int(stmt2, 1, quantity);
    sqlite3_bind_int(stmt2, 2, productId);
    if (sqlite3_step(stmt2) != SQLITE_DONE) {
        sqlite3_finalize(stmt2);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_finalize(stmt2);

    sqlite3_exec(db, "COMMIT;", 0, 0, &errMsg);
    cout << "[Success] Stock restocked and purchase recorded successfully in transaction!\n";
    return true;
}