#ifndef INVENTORYSERVICE_H
#define INVENTORYSERVICE_H

#include <string>
#include "sqlite3.h"

class InventoryService {
private:
    sqlite3* db;
    bool initDatabase();

public:
    InventoryService();
    ~InventoryService();
    
    sqlite3* getDatabaseConnection() { return db; }

    bool addProduct(const std::string& name, double purchasePrice, double sellingPrice, int stock);
    bool viewInventory();
    bool addCategory(const std::string& categoryName);
    bool addSupplier(const std::string& supplierName, const std::string& phone, const std::string& email, const std::string& address);
    bool restockProduct(int productId, int quantity, double purchasePrice);
};

#endif