#ifndef SALESSERVICE_H
#define SALESSERVICE_H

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
    bool initDatabaseWithFilename(const std::string& filename);
    int getValidInt(const std::string& prompt);
    double getValidDouble(const std::string& prompt);

public:
    SalesService();
    ~SalesService();
    
    // Blocker 5: Returns status boolean to propagate init/migration errors to caller
    bool initDatabase(); 
    
    void recordSale();
    void viewSalesHistory();
    
    sqlite3* getDatabaseConnection() { return db; }
};

#endif