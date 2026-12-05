#include "SalesService.h"
#include <iostream>
#include <iomanip>
#include <limits>
#include <cmath>

using namespace std;

SalesService::SalesService() : db(nullptr) {
    if (!initDatabase()) {
        cerr << "[Error] SalesService failed to initialize database properly.\n";
        if (db) {
            int closeRc = sqlite3_close_v2(db);
            db = nullptr;
            if (closeRc != SQLITE_OK) {
                cerr << "[Error] Failed to close sales database after initialization failure: "
                     << sqlite3_errstr(closeRc) << endl;
            }
        }
    }
}

SalesService::~SalesService() {
    if (db) {
        int closeRc = sqlite3_close_v2(db);
        if (closeRc != SQLITE_OK) {
            cerr << "[Error] Failed to close sales database: "
                 << sqlite3_errstr(closeRc) << endl;
        }
        db = nullptr;
    }
}

int SalesService::getValidInt(const string& prompt) {
    int value;
    while (true) {
        cout << prompt;
        cin >> value;
        if (cin.eof()) {
            cout << "\n[Error] Input ended before a value was entered.\n";
            return 0;
        }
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
    sqlite3* candidateDb = nullptr;
    int rc = sqlite3_open(filename.c_str(), &candidateDb);
    auto failInitialization = [&](const string& message) {
        cerr << "[SQL Error] " << message << endl;
        if (candidateDb) {
            int closeRc = sqlite3_close_v2(candidateDb);
            candidateDb = nullptr;
            if (closeRc != SQLITE_OK) {
                cerr << "[SQL Error] Failed to close temporary sales database: "
                     << sqlite3_errstr(closeRc) << endl;
            }
        }
        return false;
    };

    if (rc != SQLITE_OK) {
        string error = candidateDb ? sqlite3_errmsg(candidateDb) : sqlite3_errstr(rc);
        return failInitialization("Can't open database: " + error);
    }

    auto executeInitializationSql = [&](const string& sql,
                                        const string& operation) {
        char* errMsg = nullptr;
        int execRc = sqlite3_exec(candidateDb, sql.c_str(), nullptr, nullptr, &errMsg);
        if (execRc != SQLITE_OK) {
            string error = errMsg ? errMsg : sqlite3_errmsg(candidateDb);
            sqlite3_free(errMsg);
            return failInitialization(operation + ": " + error);
        }
        sqlite3_free(errMsg);
        return true;
    };

    if (!executeInitializationSql(
            "PRAGMA foreign_keys = ON;",
            "Failed to enable foreign keys")) {
        return false;
    }

    sqlite3_stmt* foreignKeysStmt = nullptr;
    rc = sqlite3_prepare_v2(
        candidateDb, "PRAGMA foreign_keys;", -1, &foreignKeysStmt, nullptr
    );
    if (rc != SQLITE_OK) {
        string error = sqlite3_errmsg(candidateDb);
        if (foreignKeysStmt) {
            int finalizeRc = sqlite3_finalize(foreignKeysStmt);
            if (finalizeRc != SQLITE_OK) {
                error += string("; statement finalization failed: ") +
                         sqlite3_errmsg(candidateDb);
            }
        }
        return failInitialization(
            "Failed to prepare foreign-key verification: " + error
        );
    }

    int foreignKeysStepRc = sqlite3_step(foreignKeysStmt);
    bool foreignKeysEnabled =
        foreignKeysStepRc == SQLITE_ROW &&
        sqlite3_column_int(foreignKeysStmt, 0) == 1;
    int foreignKeysFinalizeRc = sqlite3_finalize(foreignKeysStmt);
    if (!foreignKeysEnabled || foreignKeysFinalizeRc != SQLITE_OK) {
        string error = sqlite3_errmsg(candidateDb);
        if (foreignKeysStepRc != SQLITE_ROW) {
            error = sqlite3_errmsg(candidateDb);
        } else if (!foreignKeysEnabled) {
            error = "PRAGMA foreign_keys did not return ON.";
        }
        return failInitialization(
            "Failed to verify foreign keys: " + error
        );
    }

    // Reuse the schema initialized by InventoryService.
    string sql =
        "CREATE TABLE IF NOT EXISTS sales ("
        "sale_id INTEGER PRIMARY KEY AUTOINCREMENT, "
        "product_id INTEGER, "
        "item_name TEXT NOT NULL, "
        "quantity INTEGER NOT NULL, "
        "price_per_unit REAL NOT NULL, "
        "total_amount REAL NOT NULL, "
        "FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT);";
    if (!executeInitializationSql(sql, "Failed to create sales table")) {
        return false;
    }

    bool hasProductId = false;
    bool hasItemName = false;
    sqlite3_stmt* stmt = nullptr;
    rc = sqlite3_prepare_v2(
        candidateDb, "PRAGMA table_info(sales);", -1, &stmt, nullptr
    );
    if (rc != SQLITE_OK) {
        string error = sqlite3_errmsg(candidateDb);
        if (stmt) {
            int finalizeRc = sqlite3_finalize(stmt);
            if (finalizeRc != SQLITE_OK) {
                error += string("; statement finalization failed: ") +
                         sqlite3_errmsg(candidateDb);
            }
        }
        return failInitialization(
            "Failed to prepare sales schema inspection: " + error
        );
    }

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
        const char* colName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
        if (colName && string(colName) == "product_id") hasProductId = true;
        if (colName && string(colName) == "item_name") hasItemName = true;
    }

    string schemaError;
    if (stepRc != SQLITE_DONE) {
        schemaError = sqlite3_errmsg(candidateDb);
    }
    int schemaFinalizeRc = sqlite3_finalize(stmt);
    if (stepRc != SQLITE_DONE || schemaFinalizeRc != SQLITE_OK) {
        if (schemaError.empty()) schemaError = sqlite3_errmsg(candidateDb);
        return failInitialization(
            "Failed to inspect sales table schema: " + schemaError
        );
    }

    if (!hasProductId &&
        !executeInitializationSql(
            "ALTER TABLE sales ADD COLUMN product_id INTEGER REFERENCES products(product_id);",
            "Failed to add sales product_id column")) {
        return false;
    }

    if (!hasItemName &&
        !executeInitializationSql(
            "ALTER TABLE sales ADD COLUMN item_name TEXT;",
            "Failed to add sales item_name column")) {
        return false;
    }

    sqlite3* previousDb = db;
    db = candidateDb;
    candidateDb = nullptr;
    if (previousDb) {
        int closeRc = sqlite3_close_v2(previousDb);
        if (closeRc != SQLITE_OK) {
            cerr << "[SQL Error] Failed to close previous sales database: "
                 << sqlite3_errstr(closeRc) << endl;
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
    if (productId <= 0) {
        return;
    }
    int quantitySold = getValidInt("Enter Quantity Sold: ");

    if (quantitySold <= 0) {
        cout << "[Error] Quantity must be greater than zero.\n";
        return;
    }

    char* errMsg = nullptr;
    int rc = sqlite3_exec(db, "BEGIN IMMEDIATE;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to begin immediate transaction: "
             << (errMsg ? errMsg : sqlite3_errmsg(db)) << "\n";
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
        int finalizeRc = sqlite3_finalize(checkStmt);
        if (finalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize product query: ") +
                              sqlite3_errmsg(db);
        }
        rollbackWithError(operationError);
        return;
    }

    string productName = "";
    double sellingPrice = 0.0;
    sqlite3_int64 currentStock = 0;
    bool productFound = false;

    rc = sqlite3_step(checkStmt);
    if (rc == SQLITE_ROW) {
        productFound = true;
        const unsigned char* productNameText = sqlite3_column_text(checkStmt, 0);
        productName = productNameText
            ? reinterpret_cast<const char*>(productNameText)
            : "Unknown Product";
        sellingPrice = sqlite3_column_double(checkStmt, 1);
        currentStock = sqlite3_column_int64(checkStmt, 2);
    }
    int checkFinalizeRc = sqlite3_finalize(checkStmt);

    if (rc != SQLITE_ROW && rc != SQLITE_DONE) {
        rollbackWithError(string("Failed to query product: ") + sqlite3_errmsg(db));
        return;
    }
    if (checkFinalizeRc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to finalize product query: ") + sqlite3_errmsg(db)
        );
        return;
    }

    if (!productFound) {
        rollbackWithError("Product ID " + to_string(productId) + " does not exist in inventory!");
        return;
    }

    if (currentStock < 0 || currentStock > numeric_limits<int>::max()) {
        rollbackWithError("Product stock is outside the supported numeric range.");
        return;
    }

    if (currentStock < quantitySold) {
        rollbackWithError("Insufficient stock! Available stock for '" + productName + "': " +
                          to_string(currentStock));
        return;
    }

    if (!std::isfinite(sellingPrice) || sellingPrice < 0) {
        rollbackWithError("Product selling price is not a finite non-negative value.");
        return;
    }

    double totalAmount = quantitySold * sellingPrice;
    if (!std::isfinite(totalAmount)) {
        rollbackWithError("Sale total is outside the supported numeric range.");
        return;
    }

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
        int updateFinalizeRc = sqlite3_finalize(updateStmt);
        if (updateFinalizeRc != SQLITE_OK) {
            rollbackWithError(
                string("Failed to finalize stock update: ") + sqlite3_errmsg(db)
            );
            return;
        }
        rollbackWithError(operationError);
        return;
    }

    if (sqlite3_step(updateStmt) != SQLITE_DONE) {
        string operationError = string("Could not update product stock quantity: ") + sqlite3_errmsg(db);
        int finalizeRc = sqlite3_finalize(updateStmt);
        if (finalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize stock update: ") +
                              sqlite3_errmsg(db);
        }
        rollbackWithError(operationError);
        return;
    }
    int updateFinalizeRc = sqlite3_finalize(updateStmt);
    if (updateFinalizeRc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to finalize stock update: ") + sqlite3_errmsg(db)
        );
        return;
    }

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
        int insertFinalizeRc = sqlite3_finalize(insertStmt);
        if (insertFinalizeRc != SQLITE_OK) {
            rollbackWithError(
                string("Failed to finalize sale insert: ") + sqlite3_errmsg(db)
            );
            return;
        }
        rollbackWithError(operationError);
        return;
    }

    if (sqlite3_step(insertStmt) != SQLITE_DONE) {
        string operationError = string("Could not insert sale record: ") + sqlite3_errmsg(db);
        int finalizeRc = sqlite3_finalize(insertStmt);
        if (finalizeRc != SQLITE_OK) {
            operationError += string("; failed to finalize sale insert: ") +
                              sqlite3_errmsg(db);
        }
        rollbackWithError(operationError);
        return;
    }
    int insertFinalizeRc = sqlite3_finalize(insertStmt);
    if (insertFinalizeRc != SQLITE_OK) {
        rollbackWithError(
            string("Failed to finalize sale insert: ") + sqlite3_errmsg(db)
        );
        return;
    }

    errMsg = nullptr;
    rc = sqlite3_exec(db, "COMMIT;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        string commitError = string("Transaction commit failed: ") +
                             (errMsg ? errMsg : sqlite3_errmsg(db));
        sqlite3_free(errMsg);
        rollbackWithError(commitError);
        return;
    }
    sqlite3_free(errMsg);

    sqlite3_int64 saleId = sqlite3_last_insert_rowid(db);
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

    int stepRc;
    while ((stepRc = sqlite3_step(stmt)) == SQLITE_ROW) {
        SaleItem sale;
        sale.saleId = sqlite3_column_int(stmt, 0);
        sale.productId = sqlite3_column_int(stmt, 1);
        const char* productName =
            reinterpret_cast<const char*>(sqlite3_column_text(stmt, 2));
        sale.productName = productName ? productName : "Unknown Product";
        sale.quantity = sqlite3_column_int(stmt, 3);
        sale.pricePerUnit = sqlite3_column_double(stmt, 4);
        sale.totalAmount = sqlite3_column_double(stmt, 5);
        salesRecords.push_back(sale);
    }
    string stepError;
    if (stepRc != SQLITE_DONE) {
        stepError = sqlite3_errmsg(db);
    }
    int finalizeRc = sqlite3_finalize(stmt);
    if (stepRc != SQLITE_DONE) {
        cout << "[Error] Failed while reading sales history: "
             << stepError << "\n";
        return;
    }
    if (finalizeRc != SQLITE_OK) {
        cout << "[Error] Failed to finalize sales history query: "
             << sqlite3_errmsg(db) << "\n";
        return;
    }

    if (salesRecords.empty()) {
        cout << "\n[Info] No sales records found in database.\n";
        return;
    }

    double totalRevenue = 0.0;
    for (const auto& sale : salesRecords) {
        if (!std::isfinite(sale.pricePerUnit) ||
            !std::isfinite(sale.totalAmount)) {
            cout << "[Error] Sales history contains a non-finite amount.\n";
            return;
        }
        totalRevenue += sale.totalAmount;
        if (!std::isfinite(totalRevenue)) {
            cout << "[Error] Total revenue exceeds the supported numeric range.\n";
            return;
        }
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

    for (const auto& sale : salesRecords) {
        cout << left << setw(10) << sale.saleId 
             << setw(12) << sale.productId
             << setw(18) << sale.productName 
             << setw(8)  << sale.quantity 
             << setw(10) << fixed << setprecision(2) << sale.pricePerUnit 
             << setw(12) << sale.totalAmount << endl;
    }
    cout << "-----------------------------------------------------------------\n";
    cout << "Total Revenue Generated: $" << fixed << setprecision(2) << totalRevenue << "\n";
    cout << "=================================================================\n";
}