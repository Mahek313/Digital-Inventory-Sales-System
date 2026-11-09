#include "InventoryService.h"
#include <iostream>

using namespace std;

InventoryService::InventoryService() : db(nullptr) {
    if (!initDatabase()) {
        cerr << "[Error] InventoryService failed to initialize database.\n";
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
        cerr << "[Error] InventoryService can't open database: " << sqlite3_errmsg(db) << endl;
        return false;
    }

    char* errMsg = nullptr;
    // Initialize the products table with the correct schema
    string sql = "CREATE TABLE IF NOT EXISTS products ("
                 "product_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                 "product_name TEXT NOT NULL, "
                 "selling_price REAL NOT NULL, "
                 "stock_quantity INTEGER NOT NULL);";
    
    rc = sqlite3_exec(db, sql.c_str(), 0, 0, &errMsg);
    if (rc != SQLITE_OK) {
        cerr << "[SQL Error] Failed to create products table: " << errMsg << endl;
        sqlite3_free(errMsg);
        return false;
    }

    return true;
}