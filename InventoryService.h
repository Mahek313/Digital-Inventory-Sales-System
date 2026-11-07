#ifndef INVENTORY_SERVICE_H
#define INVENTORY_SERVICE_H

#include <string>
#include <vector>
#include "sqlite3.h"

struct Product {
    int productId;
    std::string productName;
    int categoryId;
    std::string categoryName;
    std::string description;
    double purchasePrice;
    double sellingPrice;
    int stockQuantity;
    int lowStockThreshold;
    std::string createdAt;
    std::string updatedAt;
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
    std::string productName;
    std::string supplierName;
    int quantity;
    double purchasePrice;
    double totalAmount;
    std::string purchaseDate;
};

struct InventorySummary {
    int totalProducts;
    int totalUnits;
    int lowStockProducts;
    int outOfStockProducts;
    double inventoryPurchaseValue;
};

class InventoryService {
public:
    InventoryService();
    ~InventoryService();

    InventoryService(const InventoryService&) = delete;
    InventoryService& operator=(const InventoryService&) = delete;

    bool open(std::string& error);

    bool addProduct(const Product& product, std::string& error);
    bool listProducts(std::vector<Product>& products, std::string& error);
    bool findProduct(int productId, Product& product, std::string& error);
    bool searchProducts(const std::string& term, std::vector<Product>& products, std::string& error);
    bool updateProduct(const Product& product, std::string& error);
    bool deleteProduct(int productId, std::string& error);

    bool addCategory(const std::string& name, std::string& error);
    bool listCategories(std::vector<Category>& categories, std::string& error);
    bool updateCategory(int categoryId, const std::string& name, std::string& error);
    bool deleteCategory(int categoryId, std::string& error);

    bool addSupplier(const Supplier& supplier, std::string& error);
    bool listSuppliers(std::vector<Supplier>& suppliers, std::string& error);
    bool searchSuppliers(const std::string& term, std::vector<Supplier>& suppliers, std::string& error);
    bool updateSupplier(const Supplier& supplier, std::string& error);
    bool deleteSupplier(int supplierId, std::string& error);

    bool recordPurchase(int productId, int supplierId, int quantity,
                        double purchasePrice, std::string& error);
    bool listPurchases(std::vector<Purchase>& purchases, std::string& error);
    bool getInventorySummary(InventorySummary& summary, std::string& error);
    bool listStock(std::vector<Product>& products, std::string& error, int filter = 0);

private:
    sqlite3* db;
};

#endif
