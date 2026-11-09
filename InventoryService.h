#ifndef INVENTORYSERVICE_H
#define INVENTORYSERVICE_H

#include <string>
#include <vector>
#include "sqlite3.h"

struct Product {
    int productId;
    std::string productName;
    double purchasePrice;
    double sellingPrice;
    int stockQuantity;
};

struct Category {
    int categoryId;
    std::string categoryName;
};

struct Supplier {
    int supplierId;
    std::string supplierName;
    std::string phone;
    std::string email;
    std::string address;
};

struct Purchase {
    int purchaseId;
    int productId;
    int quantity;
    double purchasePrice;
    std::string timestamp;
};

class InventoryService {
private:
    sqlite3* db;
    bool createTables();

public:
    InventoryService();
    ~InventoryService();

    bool open(const std::string& filename = "inventory.db");
    sqlite3* getDatabaseConnection() const { return db; }

    // Product CRUD & Management
    bool addProduct(const Product& product, std::string& errorMsg);
    bool updateProduct(int productId, const Product& product, std::string& errorMsg);
    bool deleteProduct(int productId, std::string& errorMsg);
    bool searchProductByName(const std::string& name, std::vector<Product>& results);
    bool getProductById(int productId, Product& product);
    bool viewInventory();

    // Categories Management
    bool addCategory(const std::string& categoryName, std::string& errorMsg);
    bool viewCategories(std::vector<Category>& categories);

    // Suppliers Management
    bool addSupplier(const std::string& supplierName, const std::string& phone, const std::string& email, const std::string& address, std::string& errorMsg);
    bool viewSuppliers(std::vector<Supplier>& suppliers);

    // Purchases / Restock Workflow (Transactional with strict error checking)
    bool recordPurchase(int productId, int quantity, double purchasePrice, std::string& errorMsg);
    bool viewPurchaseHistory();

    // Reports & Summary
    bool getInventorySummary();
    bool filterStock(int maxStock);
};

#endif