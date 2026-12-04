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
    int categoryId;
    int supplierId;
    int threshold;
    int reorderQuantity;
    std::string notes;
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
    int supplierId;
    int quantity;
    double purchasePrice;
    double totalCost;
    std::string timestamp;
    std::string productName;
    std::string supplierName;
};

struct InventorySummary {
    int totalProducts;
    int totalItems;
    double totalPurchaseValue;
    double totalRetailValue;
    int lowStockCount;
    int outOfStockCount;
};

class InventoryService {
private:
    sqlite3* db;
    bool createTables();
    bool checkAndMigrateSchema();
    bool columnExists(
        const std::string& tableName,
        const std::string& columnName,
        bool& exists,
        std::string& errorMsg
    );
    bool executeMigrationStep(const std::string& sql, std::string& errorMsg);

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

    // Category Management
    bool addCategory(const std::string& categoryName, std::string& errorMsg);
    bool updateCategory(int categoryId, const std::string& newCategoryName, std::string& errorMsg);
    bool deleteCategory(int categoryId, std::string& errorMsg);
    bool viewCategories(std::vector<Category>& categories);

    // Supplier Management
    bool addSupplier(const std::string& supplierName, const std::string& phone, const std::string& email, const std::string& address, std::string& errorMsg);
    bool updateSupplier(int supplierId, const Supplier& supplier, std::string& errorMsg);
    bool deleteSupplier(int supplierId, std::string& errorMsg);
    bool searchSupplierByName(const std::string& name, std::vector<Supplier>& results);
    bool viewSuppliers(std::vector<Supplier>& suppliers);

    // Purchases / Restock Workflow (Validation & Overloads)
    bool recordPurchase(int productId, int quantity, double purchasePrice, std::string& errorMsg);
    bool recordPurchase(int productId, int supplierId, int quantity, double purchasePrice, std::string& errorMsg);
    bool viewPurchaseHistory();
    bool getPurchasesByProductId(int productId, std::vector<Purchase>& purchases);
    bool getPurchasesBySupplierId(int supplierId, std::vector<Purchase>& purchases);

    // Summary & Filtering Reports (Overloaded for Compatibility)
    bool getInventorySummary();
    bool getInventorySummary(InventorySummary& summary);
    bool filterStock(int maxStock, bool lowStockOnly = false);
};

#endif