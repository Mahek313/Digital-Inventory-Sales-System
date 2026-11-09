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

    // 1. Enable Foreign Keys enforcement
    char* errMsg = nullptr;
    rc = sqlite3_exec(db, "PRAGMA foreign_keys = ON;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[SQL Error] Failed to enable foreign keys: " << errMsg << endl;
        sqlite3_free(errMsg);
    }

    // 2. Create sales table with product_id foreign key constraint
    string sql = "CREATE TABLE IF NOT EXISTS sales ("
                 "sale_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                 "product_id INTEGER NOT NULL, "
                 "quantity INTEGER NOT NULL, "
                 "price_per_unit REAL NOT NULL, "
                 "total_amount REAL NOT NULL, "
                 "FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT);";
    
    rc = sqlite3_exec(db, sql.c_str(), 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[SQL Error] " << errMsg << endl;
        sqlite3_free(errMsg);
    }

    // 3. Safe migration check: add product_id if legacy sales table exists without it
    string migrateSql = "ALTER TABLE sales ADD COLUMN product_id INTEGER REFERENCES products(product_id);";
    sqlite3_exec(db, migrateSql.c_str(), 0, 0, nullptr); // Ignored if column already exists
}

void SalesService::recordSale() {
    cout << "\n--- Record New Sale ---\n";
    int productId = getValidInt("Enter Product ID: ");
    int quantitySold = getValidInt("Enter Quantity Sold: ");

    // Start Transaction for Atomicity
    char* errMsg = nullptr;
    int rc = sqlite3_exec(db, "BEGIN TRANSACTION;", 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to begin transaction: " << errMsg << "\n";
        sqlite3_free(errMsg);
        return;
    }

    // Step 1: Check if product exists and fetch current stock & selling price
    string checkSql = "SELECT product_name, selling_price, stock_quantity FROM products WHERE product_id = ?;";
    sqlite3_stmt* checkStmt;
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

    // Step 3: Insert into sales table
    string insertSql = "INSERT INTO sales (product_id, quantity, price_per_unit, total_amount) VALUES (?, ?, ?, ?);";
    sqlite3_stmt* insertStmt;
    rc = sqlite3_prepare_v2(db, insertSql.c_str(), -1, &insertStmt, nullptr);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to prepare insert statement: " << sqlite3_errmsg(db) << "\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    sqlite3_bind_int(insertStmt, 1, productId);
    sqlite3_bind_int(insertStmt, 2, quantitySold);
    sqlite3_bind_double(insertStmt, 3, sellingPrice);
    sqlite3_bind_double(insertStmt, 4, totalAmount);

    if (sqlite3_step(insertStmt) != SQLITE_DONE) {
        cout << "[Error] Could not insert sale record.\n";
        sqlite3_finalize(insertStmt);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }
    sqlite3_finalize(insertStmt);

    // Step 4: Deduct stock from products table
    string updateSql = "UPDATE products SET stock_quantity = stock_quantity - ? WHERE product_id = ?;";
    sqlite3_stmt* updateStmt;
    rc = sqlite3_prepare_v2(db, updateSql.c_str(), -1, &updateStmt, nullptr);
    if (rc != SQLITE_OK) {
        cout << "[Error] Failed to prepare stock update statement: " << sqlite3_errmsg(db) << "\n";
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }

    sqlite3_bind_int(updateStmt, 1, quantitySold);
    sqlite3_bind_int(updateStmt, 2, productId);

    if (sqlite3_step(updateStmt) != SQLITE_DONE) {
        cout << "[Error] Could not update product stock quantity.\n";
        sqlite3_finalize(updateStmt);
        sqlite3_exec(db, "ROLLBACK;", 0, 0, nullptr);
        return;
    }
    sqlite3_finalize(updateStmt);

    // Step 5: Commit Transaction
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
    // Use LEFT JOIN to safely handle records even if product reference is missing
    string sql = "SELECT s.sale_id, s.product_id, COALESCE(p.product_name, 'Unknown Product'), "
                 "s.quantity, s.price_per_unit, s.total_amount "
                 "FROM sales s LEFT JOIN products p ON s.product_id = p.product_id;";
    sqlite3_stmt* stmt;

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