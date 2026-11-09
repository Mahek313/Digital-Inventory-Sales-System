#ifndef SALES_SERVICE_H
#define SALES_SERVICE_H

#include <string>
#include <vector>
#include "sqlite3.h"

struct SaleItem {
    int saleId;
    int productId;
    std::string productName;
    int quantity;
    double pricePerUnit;
    double totalAmount;
};

class SalesService {
private:
    sqlite3* db;

    int getValidInt(const std::string& prompt);
    double getValidDouble(const std::string& prompt);
    void initDatabase();

public:
    SalesService();
    ~SalesService();

    void recordSale();
    void viewSalesHistory();

    // Getter method to share the database connection with InventoryService
    sqlite3* getDatabaseConnection() const { return db; }
};

#endif