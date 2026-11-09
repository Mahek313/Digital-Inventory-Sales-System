#include "SalesService.h"
#include <iostream>
#include <iomanip>
#include <limits>

using namespace std;

SalesService::SalesService() {
    initDatabase();
}

SalesService::~SalesService() {
    if (db) {
        sqlite3_close(db);
    }
}

int SalesService::getValidInt(const string& prompt) {
    int value;
    while (true) {
        cout << prompt;
        cin >> value;
        if (cin.fail() || value <= 0) {
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            cout << "[Error] Invalid input. Please enter a valid positive number.\n";
        } else {
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            return value;
        }
    }
}

double SalesService::getValidDouble(const string& prompt) {
    double value;
    while (true) {
        cout << prompt;
        cin >> value;
        if (cin.fail() || value < 0) {
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            cout << "[Error] Invalid input. Please enter a valid amount.\n";
        } else {
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            return value;
        }
    }
}

void SalesService::initDatabase() {
    int rc = sqlite3_open("inventory.db", &db);
    if (rc) {
        cout << "[Error] Can't open database: " << sqlite3_errmsg(db) << endl;
        return;
    }

    char* errMsg = nullptr;
    // 1. Enable Foreign Keys enforcement
    rc = sqlite3_exec(db, "PRAGMA foreign_keys = ON;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[SQL Error] Failed to enable foreign keys: " << errMsg << endl;
        sqlite3_free(errMsg);
    }

    // 2. Ensure products table exists as a fallback
    string createProductsSql = "CREATE TABLE IF NOT EXISTS products ("
                               "product_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                               "product_name TEXT NOT NULL, "
                               "price REAL NOT NULL, "
                               "stock_quantity INTEGER NOT NULL);";
    rc = sqlite3_exec(db, createProductsSql.c_str(), 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[SQL Error] Failed to create products table: " << errMsg << endl;
        sqlite3_free(errMsg);
    }

    // 3. Create sales table with full schema if not exists
    string sql = "CREATE TABLE IF NOT EXISTS sales ("
                 "sale_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                 "product_id INTEGER, "
                 "item_name TEXT NOT NULL, "
                 "quantity INTEGER NOT NULL, "
                 "price_per_unit REAL NOT NULL, "
                 "total_amount REAL NOT NULL, "
                 "FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT);";
    
    rc = sqlite3_exec(db, sql.c_str(), 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[SQL Error] Failed to create sales table: " << errMsg << endl;
        sqlite3_free(errMsg);
    }

    // 4. Robust Migration Check: check table_info for product_id and item_name without silent ignores
    bool hasProductId = false;
    bool hasItemName = false;
    string checkCols = "PRAGMA table_info(sales);";
    sqlite3_stmt* stmt = nullptr;
    if (sqlite3_prepare_v2(db, checkCols.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
        while (sqlite3_step(stmt) == SQLITE_ROW) {
            const char* colName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
            if (colName) {
                if (string(colName) == "product_id") hasProductId = true;
                if (string(colName) == "item_name") hasItemName = true;
            }
        }
        sqlite3_finalize(stmt);
    }

    if (!hasProductId) {
        string migrate1 = "ALTER TABLE sales ADD COLUMN product_id INTEGER REFERENCES products(product_id);";
        rc = sqlite3_exec(db, migrate1.c_str(), 0, 0, &errMsg);
        if (rc != SQLITE_OK) {
            cout << "[Migration Error] Failed to add product_id column: " << errMsg << endl;
            sqlite3_free(errMsg);
        }
    }

    if (!hasItemName) {
        string migrate2 = "ALTER TABLE sales ADD COLUMN item_name TEXT;";
        rc = sqlite3_exec(db, migrate2.c_str(), 0, 0, &errMsg);
        if (rc != SQLITE_OK) {
            cout << "[Migration Error] Failed to add item_name column: " << errMsg << endl;
            sqlite3_free(errMsg);
        }
    }
}

void SalesService::recordSale() {
    cout << "\n--- Record New Sale ---\n";
    int productId = getValidInt("Enter Product ID: ");
    int quantitySold = getValidInt("Enter Quantity Sold: ");

    if (quantitySold <= 0) {
        cout << "[Error] Quantity must be greater than zero.\n";
        return;
    }

    char* errMsg = nullptr;
    // BEGIN IMMEDIATE transaction locking for ACID concurrency safety
    int rc = sqlite3_exec(db, "BEGIN IMMEDIATE;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to begin immediate transaction: " << errMsg << "\n";
        sqlite3_free(errMsg);
        return;
    }

    // Step 1: Query product details using product_name
    string checkSql = "SELECT product_name, price, stock_quantity FROM products WHERE product_id = ?;";
    sqlite3_stmt* checkStmt = nullptr;
    rc = sqlite3_prepare_v2(db, checkSql.c_str(), -1, &checkStmt, nullptr);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to query product: " << sqlite3_errmsg(db) << "\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    sqlite3_bind_int(checkStmt, 1, productId);

    string productName = "";
    double sellingPrice = 0.0;
    int currentStock = 0;
    bool productFound = false;

    if (sqlite3_step(checkStmt) == SQLITE_ROW) {
        productFound = true;
        productName = reinterpret_cast<const char*>(sqlite3_column_text(checkStmt, 0));
        sellingPrice = sqlite3_column_double(checkStmt, 1);
        currentStock = sqlite3_column_int(checkStmt, 2);
    }
    sqlite3_finalize(checkStmt);

    if (!productFound) {
        cout << "[Error] Product ID " << productId << " does not exist in inventory!\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    // Step 2: Validate stock availability
    if (currentStock < quantitySold) {
        cout << "[Error] Insufficient stock! Available stock for '" << productName << "': " << currentStock << "\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    double totalAmount = quantitySold * sellingPrice;

    // Step 3: Conditional stock update with stock_quantity >= quantity
    string updateSql = "UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ? AND stock_quantity >= ?;";
    sqlite3_stmt* updateStmt = nullptr;
    rc = sqlite3_prepare_v2(db, updateSql.c_str(), -1, &updateStmt, nullptr);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to prepare stock update statement: " << sqlite3_errmsg(db) << "\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    sqlite3_bind_int(updateStmt, 1, quantitySold);
    sqlite3_bind_int(updateStmt, 2, productId);
    sqlite3_bind_int(updateStmt, 3, quantitySold);

    if (sqlite3_step(updateStmt) != SQLITE_DONE) {
        cout << "[Error] Could not update product stock quantity.\n";
        sqlite3_finalize(updateStmt);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }
    sqlite3_finalize(updateStmt);

    // Verify exactly one row was affected
    if (sqlite3_changes(db) != 1) {
        cout << "[Error] Stock update conflict or row mismatch. Rolling back transaction.\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    // Step 4: Insert sale record including item_name
    string insertSql = "INSERT INTO sales (product_id, item_name, quantity, price_per_unit, total_amount) VALUES (?, ?, ?, ?, ?);";
    sqlite3_stmt* insertStmt = nullptr;
    rc = sqlite3_prepare_v2(db, insertSql.c_str(), -1, &insertStmt, nullptr);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to prepare insert statement: " << sqlite3_errmsg(db) << "\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    sqlite3_bind_int(insertStmt, 1, productId);
    sqlite3_bind_text(insertStmt, 2, productName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(insertStmt, 3, quantitySold);
    sqlite3_bind_double(insertStmt, 4, sellingPrice);
    sqlite3_bind_double(insertStmt, 5, totalAmount);

    if (sqlite3_step(insertStmt) != SQLITE_DONE) {
        cout << "[Error] Could not insert sale record.\n";
        sqlite3_finalize(insertStmt);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }
    sqlite3_finalize(insertStmt);

    // Step 5: Commit transaction
    rc = sqlite3_exec(db, "COMMIT;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[Error] Transaction commit failed: " << errMsg << "\n";
        sqlite3_free(errMsg);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    int saleId = static_cast<int>(sqlite3_last_insert_rowid(db));
    cout << "\n[Success] Sale recorded successfully! Sale ID: " << saleId 
         << " | Item: " << productName 
         << " | Unit Price: $" << fixed << setprecision(2) << sellingPrice 
         << " | Total: $" << totalAmount << "\n";
}

void SalesService::viewSalesHistory() {
    vector<SaleItem> salesRecords;
    // Use exact requested COALESCE format for historical record compatibility
    string sql = "SELECT s.sale_id, s.product_id, COALESCE(p.product_name, s.item_name, 'Unknown Product'), "
                 "s.quantity, s.price_per_unit, s.total_amount "
                 "FROM sales s LEFT JOIN products p ON s.product_id = p.product_id;";
    sqlite3_stmt* stmt = nullptr;

    int rc = sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to fetch sales history: " << sqlite3_errmsg(db) << "\n";
        return;
    }

    while (sqlite3_step(stmt) == SQLITE_ROW) {
        SaleItem sale;
        sale.saleId = sqlite3_column_int(stmt, 0);
        sale.productId = sqlite3_column_int(stmt, 1);
        sale.productName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2));
        sale.quantity = sqlite3_column_int(stmt, 3);
        sale.pricePerUnit = sqlite3_column_double(stmt, 4);
        sale.totalAmount = sqlite3_column_double(stmt, 5);
        salesRecords.push_back(sale);
    }
    sqlite3_finalize(stmt);

    if (salesRecords.empty()) {
        cout << "\n[Info] No sales records found in database.\n";
        return;
    }

    cout << "\n=================================================================\n";
    cout << "              SALES HISTORY REPORT (SQLite)                      \n";
    cout << "=================================================================\n";
    cout << left << setw(10) << "Sale ID" 
         << setw(12) << "Prod ID"
         << setw(18) << "Item Name" 
         << setw(8)  << "Qty" 
         << setw(10) << "Price" 
         << setw(12) << "Total" << endl;
    cout << "-----------------------------------------------------------------\n";

    double totalRevenue = 0.0;
    for (const auto& sale : salesRecords) {
        cout << left << setw(10) << sale.saleId 
             << setw(12) << sale.productId
             << setw(18) << sale.productName 
             << setw(8)  << sale.quantity 
             << setw(10) << fixed << setprecision(2) << sale.pricePerUnit 
             << setw(12) << sale.totalAmount << endl;
        totalRevenue += sale.totalAmount;
    }
    cout << "-----------------------------------------------------------------\n";
    cout << "Total Revenue Generated: $" << fixed << setprecision(2) << totalRevenue << "\n";
    cout << "=================================================================\n";
}