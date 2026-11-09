#ifndef INVENTORYSERVICE_H
#define INVENTORYSERVICE_H

#include <string>
#include "sqlite3.h"

class InventoryService {
private:
    sqlite3* db;

public:
    InventoryService();
    ~InventoryService();
    bool initDatabase();
    sqlite3* getDatabaseConnection() { return db; }
};

#endif