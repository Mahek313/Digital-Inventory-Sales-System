#include "SalesService.h"
#include <iostream>
#include <iomanip>
#include <limits>

using namespace std;

SalesService::SalesService() : db(nullptr) {
    if (!initDatabase()) {
        cerr << "[Error] SalesService failed to initialize database properly.\n";
        if (db) {
            sqlite3_close(db);
            db = nullptr;
        }
    }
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

// Blocker 5: Returns bool and handles/returns initialization and migration errors
bool SalesService::initDatabase() {
    return initDatabaseWithFilename("inventory.db");
}

bool SalesService::initDatabaseWithFilename(const string& filename) {
    int rc = sqlite3_open(filename.c_str(), &db);
    if (rc) {
        cerr << "[Error] Can't open database: " << sqlite3_errmsg(db) << endl;
        return false;
    }

    char* errMsg = nullptr;
    rc = sqlite3_exec(db, "PRAGMA foreign_keys = ON;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cerr << "[SQL Error] Failed to enable foreign keys: "
             << (errMsg ? errMsg : sqlite3_errmsg(db)) << endl;
        sqlite3_free(errMsg);
        return false;
    }

    sqlite3_stmt* foreignKeysStmt = nullptr;
    rc = sqlite3_prepare_v2(db, "PRAGMA foreign_keys;", -1, &foreignKeysStmt, nullptr);
    if (rc != SQLITE_OK || sqlite3_step(foreignKeysStmt) != SQLITE_ROW ||
        sqlite3_column_int(foreignKeysStmt, 0) != 1) {
        cerr << "[SQL Error] Failed to verify that foreign keys are enabled: "
             << (rc != SQLITE_OK ? sqlite3_errmsg(db) : "PRAGMA foreign_keys did not return ON.")
             << endl;
        sqlite3_finalize(foreignKeysStmt);
        return false;
    }
    sqlite3_finalize(foreignKeysStmt);

    // Blocker 2: Removed fallback products table creation. Reusing schema initialized by InventoryService.

    // Create sales table if not exists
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
        cerr << "[SQL Error] Failed to create sales table: " << errMsg << endl;
        sqlite3_free(errMsg);
        return false;
    }

    // Robust Migration Check with error propagation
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
    } else {
        cerr << "[Migration Error] Failed to inspect sales table schema.\n";
        return false;
    }

    if (!hasProductId) {
        string migrate1 = "ALTER TABLE sales ADD COLUMN product_id INTEGER REFERENCES products(product_id);";
        rc = sqlite3_exec(db, migrate1.c_str(), 0, 0, &errMsg);
        if (rc != SQLITE_OK) {
            cerr << "[Migration Error] Failed to add product_id column: " << errMsg << endl;
            sqlite3_free(errMsg);
            return false;
        }
    }

    if (!hasItemName) {
        string migrate2 = "ALTER TABLE sales ADD COLUMN item_name TEXT;";
        rc = sqlite3_exec(db, migrate2.c_str(), 0, 0, &errMsg);
        if (rc != SQLITE_OK) {
            cerr << "[Migration Error] Failed to add item_name column: " << errMsg << endl;
            sqlite3_free(errMsg);
            return false;
        }
    }

    return true;
}

void SalesService::recordSale() {
    if (!db) {
        cout << "[Error] Sales database is not initialized.\n";
        return;
    }

    cout << "\n--- Record New Sale ---\n";
    int productId = getValidInt("Enter Product ID: ");
    int quantitySold = getValidInt("Enter Quantity Sold: ");

    if (quantitySold <= 0) {
        cout << "[Error] Quantity must be greater than zero.\n";
        return;
    }

    char* errMsg = nullptr;
    int rc = sqlite3_exec(db, "BEGIN IMMEDIATE;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to begin immediate transaction: " << errMsg << "\n";
        sqlite3_free(errMsg);
        return;
    }

    auto rollbackWithError = [&](const string& operationError) {
        cout << "[Error] " << operationError << "\n";
        char* rollbackErr = nullptr;
        int rollbackRc = sqlite3_exec(db, "ROLLBACK;", 0, 0, &rollbackErr);
        if (rollbackRc != SQLITE_OK) {
            string rollbackError =
                rollbackErr ? rollbackErr : sqlite3_errmsg(db);
            cout << "[Error] Transaction rollback failed: "
                 << rollbackError << "\n";

            const char* databaseFilename = sqlite3_db_filename(db, "main");
            string filename = databaseFilename ? databaseFilename : "";
            int closeRc = sqlite3_close_v2(db);
            db = nullptr;
            if (closeRc != SQLITE_OK) {
                cout << "[Error] Failed to close uncertain sales connection: "
                     << sqlite3_errstr(closeRc) << "\n";
            } else if (filename.empty()) {
                cout << "[Error] Sales connection was discarded and cannot be reopened automatically.\n";
            } else if (initDatabaseWithFilename(filename)) {
                cout << "[Info] Sales connection reopened; the failed transaction was discarded.\n";
            } else {
                if (db) {
                    int recoveryCloseRc = sqlite3_close_v2(db);
                    db = nullptr;
                    if (recoveryCloseRc != SQLITE_OK) {
                        cout << "[Error] Failed to close sales connection after recovery failed: "
                             << sqlite3_errstr(recoveryCloseRc) << "\n";
                    }
                }
                cout << "[Error] Sales connection recovery failed; it is unavailable.\n";
            }
        }
        sqlite3_free(rollbackErr);
    };

    // Blocker 1: Sales must use selling_price from actual Inventory schema, not price
    string checkSql = "SELECT product_name, selling_price, stock_quantity FROM products WHERE product_id = ?;";
    sqlite3_stmt* checkStmt = nullptr;
    rc = sqlite3_prepare_v2(db, checkSql.c_str(), -1, &checkStmt, nullptr);
    if (rc != SQLITE_OK) {
        rollbackWithError(string("Failed to query product: ") + sqlite3_errmsg(db));
        return;
    }

    rc = sqlite3_bind_int(checkStmt, 1, productId);
    if (rc != SQLITE_OK) {
        string operationError = string("Failed to bind product query: ") + sqlite3_errmsg(db);
        sqlite3_finalize(checkStmt);
        rollbackWithError(operationError);
        return;
    }

    string productName = "";
    double sellingPrice = 0.0;
    int currentStock = 0;
    bool productFound = false;

    rc = sqlite3_step(checkStmt);
    if (rc == SQLITE_ROW) {
        productFound = true;
        const unsigned char* productNameText = sqlite3_column_text(checkStmt, 0);
        productName = productNameText
            ? reinterpret_cast<const char*>(productNameText)
            : "Unknown Product";
        sellingPrice = sqlite3_column_double(checkStmt, 1);
        currentStock = sqlite3_column_int(checkStmt, 2);
    }
    sqlite3_finalize(checkStmt);

    if (rc != SQLITE_ROW && rc != SQLITE_DONE) {
        rollbackWithError(string("Failed to query product: ") + sqlite3_errmsg(db));
        return;
    }

    if (!productFound) {
        rollbackWithError("Product ID " + to_string(productId) + " does not exist in inventory!");
        return;
    }

    if (currentStock < quantitySold) {
        rollbackWithError("Insufficient stock! Available stock for '" + productName + "': " +
                          to_string(currentStock));
        return;
    }

    double totalAmount = quantitySold * sellingPrice;

    string updateSql = "UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ? AND stock_quantity >= ?;";
    sqlite3_stmt* updateStmt = nullptr;
    rc = sqlite3_prepare_v2(db, updateSql.c_str(), -1, &updateStmt, nullptr);
    if (rc != SQLITE_OK) {
        rollbackWithError(string("Failed to prepare stock update statement: ") + sqlite3_errmsg(db));
        return;
    }

    rc = sqlite3_bind_int(updateStmt, 1, quantitySold);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(updateStmt, 2, productId);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(updateStmt, 3, quantitySold);
    if (rc != SQLITE_OK) {
        string operationError = string("Failed to bind stock update: ") + sqlite3_errmsg(db);
        sqlite3_finalize(updateStmt);
        rollbackWithError(operationError);
        return;
    }

    if (sqlite3_step(updateStmt) != SQLITE_DONE) {
        string operationError = string("Could not update product stock quantity: ") + sqlite3_errmsg(db);
        sqlite3_finalize(updateStmt);
        rollbackWithError(operationError);
        return;
    }
    sqlite3_finalize(updateStmt);

    if (sqlite3_changes(db) != 1) {
        rollbackWithError("Stock update conflict or row mismatch.");
        return;
    }

    string insertSql = "INSERT INTO sales (product_id, item_name, quantity, price_per_unit, total_amount) VALUES (?, ?, ?, ?, ?);";
    sqlite3_stmt* insertStmt = nullptr;
    rc = sqlite3_prepare_v2(db, insertSql.c_str(), -1, &insertStmt, nullptr);
    if (rc != SQLITE_OK) {
        rollbackWithError(string("Failed to prepare insert statement: ") + sqlite3_errmsg(db));
        return;
    }

    rc = sqlite3_bind_int(insertStmt, 1, productId);
    if (rc == SQLITE_OK) rc = sqlite3_bind_text(insertStmt, 2, productName.c_str(), -1, SQLITE_TRANSIENT);
    if (rc == SQLITE_OK) rc = sqlite3_bind_int(insertStmt, 3, quantitySold);
    if (rc == SQLITE_OK) rc = sqlite3_bind_double(insertStmt, 4, sellingPrice);
    if (rc == SQLITE_OK) rc = sqlite3_bind_double(insertStmt, 5, totalAmount);
    if (rc != SQLITE_OK) {
        string operationError = string("Failed to bind sale record: ") + sqlite3_errmsg(db);
        sqlite3_finalize(insertStmt);
        rollbackWithError(operationError);
        return;
    }

    if (sqlite3_step(insertStmt) != SQLITE_DONE) {
        string operationError = string("Could not insert sale record: ") + sqlite3_errmsg(db);
        sqlite3_finalize(insertStmt);
        rollbackWithError(operationError);
        return;
    }
    sqlite3_finalize(insertStmt);

    rc = sqlite3_exec(db, "COMMIT;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        string commitError = string("Transaction commit failed: ") +
                             (errMsg ? errMsg : sqlite3_errmsg(db));
        sqlite3_free(errMsg);
        rollbackWithError(commitError);
        return;
    }

    int saleId = static_cast<int>(sqlite3_last_insert_rowid(db));
    cout << "\n[Success] Sale recorded successfully! Sale ID: " << saleId 
         << " | Item: " << productName 
         << " | Unit Price: $" << fixed << setprecision(2) << sellingPrice 
         << " | Total: $" << totalAmount << "\n";
}

void SalesService::viewSalesHistory() {
    if (!db) {
        cout << "[Error] Sales database is not initialized.\n";
        return;
    }

    vector<SaleItem> salesRecords;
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