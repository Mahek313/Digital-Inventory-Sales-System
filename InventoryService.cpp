#include "InventoryService.h"
#include <iostream>

using namespace std;

InventoryService::InventoryService() : db(nullptr) {
    if (!open("inventory.db")) {
        cerr << "[Fatal Error] Failed to initialize database and tables. Exiting.\n";
        exit(1);
    }
}

InventoryService::~InventoryService() {
    if (db) {
        sqlite3_close(db);
    }
}

bool InventoryService::open(const string& filename) {
    int rc = sqlite3_open(filename.c_str(), &db);
    if (rc) {
        cerr << "[SQL Error] Can't open database: " << sqlite3_errmsg(db) << endl;
        return false;
    }
    return createTables();
}

bool InventoryService::createTables() {
    char* errMsg = nullptr;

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

    int rc = sqlite3_exec(db, fullSchema.c_str(), 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cerr << "[SQL Error] Schema creation failed: " << errMsg << endl;
        sqlite3_free(errMsg);
        return false;
    }
    return true;
}

bool InventoryService::addProduct(const Product& product, string& errorMsg) {
    string sql = "INSERT INTO products (product_name, purchase_price, selling_price, stock_quantity) VALUES (?, ?, ?, ?);";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 2, product.purchasePrice);
    sqlite3_bind_double(stmt, 3, product.sellingPrice);
    sqlite3_bind_int(stmt, 4, product.stockQuantity);

    if (sqlite3_step(stmt) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt);
        return false;
    }

    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::updateProduct(int productId, const Product& product, string& errorMsg) {
    string sql = "UPDATE products SET product_name = ?, purchase_price = ?, selling_price = ?, stock_quantity = ? WHERE product_id = ?;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        return false;
    }

    sqlite3_bind_text(stmt, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(stmt, 2, product.purchasePrice);
    sqlite3_bind_double(stmt, 3, product.sellingPrice);
    sqlite3_bind_int(stmt, 4, product.stockQuantity);
    sqlite3_bind_int(stmt, 5, productId);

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

bool InventoryService::searchProductByName(const string& name, vector<Product>& results) {
    string sql = "SELECT product_id, product_name, purchase_price, selling_price, stock_quantity FROM products WHERE product_name LIKE ?;";
    sqlite3_stmt* stmt;
    string searchPattern = "%" + name + "%";

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;
    sqlite3_bind_text(stmt, 1, searchPattern.c_str(), -1, SQLITE_TRANSIENT);

    results.clear();
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Product p;
        p.productId = sqlite3_column_int(stmt, 0);
        p.productName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
        p.purchasePrice = sqlite3_column_double(stmt, 2);
        p.sellingPrice = sqlite3_column_double(stmt, 3);
        p.stockQuantity = sqlite3_column_int(stmt, 4);
        results.push_back(p);
    }
    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::getProductById(int productId, Product& product) {
    string sql = "SELECT product_id, product_name, purchase_price, selling_price, stock_quantity FROM products WHERE product_id = ?;";
    sqlite3_stmt* stmt;

    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;
    sqlite3_bind_int(stmt, 1, productId);

    bool found = false;
    if (sqlite3_step(stmt) == SQLITE_ROW) {
        product.productId = sqlite3_column_int(stmt, 0);
        product.productName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
        product.purchasePrice = sqlite3_column_double(stmt, 2);
        product.sellingPrice = sqlite3_column_double(stmt, 3);
        product.stockQuantity = sqlite3_column_int(stmt, 4);
        found = true;
    }
    sqlite3_finalize(stmt);
    return found;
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

bool InventoryService::addCategory(const string& categoryName, string& errorMsg) {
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

bool InventoryService::viewCategories(vector<Category>& categories) {
    string sql = "SELECT category_id, category_name FROM categories;";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    categories.clear();
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Category c;
        c.categoryId = sqlite3_column_int(stmt, 0);
        c.categoryName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
        categories.push_back(c);
    }
    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::addSupplier(const string& supplierName, const string& phone, const string& email, const string& address, string& errorMsg) {
    string sql = "INSERT INTO suppliers (supplier_name, phone, email, address) VALUES (?, ?, ?, ?);";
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

bool InventoryService::viewSuppliers(vector<Supplier>& suppliers) {
    string sql = "SELECT supplier_id, supplier_name, phone, email, address FROM suppliers;";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    suppliers.clear();
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        Supplier s;
        s.supplierId = sqlite3_column_int(stmt, 0);
        s.supplierName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
        s.phone = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2));
        s.email = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 3));
        s.address = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 4));
        suppliers.push_back(s);
    }
    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::recordPurchase(int productId, int quantity, double purchasePrice, string& errorMsg) {
    char* errMsg = nullptr;

    if (sqlite3_exec(db, "BEGIN TRANSACTION;", 0, 0, &errMsg) != SQLITE_OK) {
        errorMsg = string("Begin Transaction Failed: ") + (errMsg ? errMsg : "Unknown error");
        sqlite3_free(errMsg);
        return false;
    }

    string sqlPurchase = "INSERT INTO purchases (product_id, quantity, purchase_price) VALUES (?, ?, ?);";
    sqlite3_stmt* stmt1;
    if (sqlite3_prepare_v2(db, sqlPurchase.c_str(), -1, &stmt1, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_bind_int(stmt1, 1, productId);
    sqlite3_bind_int(stmt1, 2, quantity);
    sqlite3_bind_double(stmt1, 3, purchasePrice);

    if (sqlite3_step(stmt1) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt1);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_finalize(stmt1);

    string sqlUpdate = "UPDATE products SET stock_quantity = stock_quantity + ?, purchase_price = ? WHERE product_id = ?;";
    sqlite3_stmt* stmt2;
    if (sqlite3_prepare_v2(db, sqlUpdate.c_str(), -1, &stmt2, nullptr) != SQLITE_OK) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_bind_int(stmt2, 1, quantity);
    sqlite3_bind_double(stmt2, 2, purchasePrice);
    sqlite3_bind_int(stmt2, 3, productId);

    if (sqlite3_step(stmt2) != SQLITE_DONE) {
        errorMsg = sqlite3_errmsg(db);
        sqlite3_finalize(stmt2);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }

    if (sqlite3_changes(db) == 0) {
        errorMsg = "Restock failed: Product ID does not exist.";
        sqlite3_finalize(stmt2);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }
    sqlite3_finalize(stmt2);

    if (sqlite3_exec(db, "COMMIT;", 0, 0, &errMsg) != SQLITE_OK) {
        errorMsg = string("Commit Failed: ") + (errMsg ? errMsg : "Unknown error");
        sqlite3_free(errMsg);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, 0);
        return false;
    }

    return true;
}

bool InventoryService::viewPurchaseHistory() {
    string sql = "SELECT p.purchase_id, pr.product_name, p.quantity, p.purchase_price, p.timestamp "
                 "FROM purchases p JOIN products pr ON p.product_id = pr.product_id;";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    cout << "\n--- PURCHASE / RESTOCK HISTORY ---\n";
    bool found = false;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        found = true;
        cout << "Purchase ID: " << sqlite3_column_int(stmt, 0)
             << " | Product: " << sqlite3_column_text(stmt, 1)
             << " | Qty: " << sqlite3_column_int(stmt, 2)
             << " | Price: $" << sqlite3_column_double(stmt, 3)
             << " | Time: " << sqlite3_column_text(stmt, 4) << endl;
    }
    if (!found) cout << "No purchase history recorded.\n";
    cout << "--------------------------------\n";
    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::getInventorySummary() {
    string sql = "SELECT COUNT(*), SUM(stock_quantity * purchase_price), SUM(stock_quantity * selling_price) FROM products;";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;

    if (sqlite3_step(stmt) == SQLITE_ROW) {
        cout << "\n--- INVENTORY SUMMARY ---\n";
        cout << "Total Unique Products: " << sqlite3_column_int(stmt, 0) << endl;
        cout << "Total Inventory Investment Value: $" << sqlite3_column_double(stmt, 1) << endl;
        cout << "Total Potential Retail Value: $" << sqlite3_column_double(stmt, 2) << endl;
        cout << "-------------------------\n";
    }
    sqlite3_finalize(stmt);
    return true;
}

bool InventoryService::filterStock(int maxStock) {
    string sql = "SELECT product_id, product_name, stock_quantity FROM products WHERE stock_quantity <= ?;";
    sqlite3_stmt* stmt;
    if (sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr) != SQLITE_OK) return false;
    sqlite3_bind_int(stmt, 1, maxStock);

    cout << "\n--- LOW STOCK FILTER (<= " << maxStock << ") ---\n";
    bool found = false;
    while (sqlite3_step(stmt) == SQLITE_ROW) {
        found = true;
        cout << "ID: " << sqlite3_column_int(stmt, 0)
             << " | Name: " << sqlite3_column_text(stmt, 1)
             << " | Stock: " << sqlite3_column_int(stmt, 2) << endl;
    }
    if (!found) cout << "No products match low stock filter.\n";
    cout << "------------------------------------\n";
    sqlite3_finalize(stmt);
    return true;
}