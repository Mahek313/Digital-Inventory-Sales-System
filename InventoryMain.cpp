#include "InventoryService.h"

#include <cstdlib>
#include <iomanip>
#include <iostream>
#include <limits>
#include <sstream>

namespace {

bool inputEnded = false;

bool readLine(const std::string& prompt, std::string& value) {
    std::cout << prompt;
    if (!std::getline(std::cin, value)) {
        inputEnded = true;
        return false;
    }
    return true;
}

bool readInteger(const std::string& prompt, int minimum, int& value) {
    while (true) {
        std::string text;
        if (!readLine(prompt, text)) return false;
        std::istringstream input(text);
        char extra;
        if ((input >> value) && !(input >> extra) && value >= minimum) return true;
        std::cout << "[Error] Enter a whole number of at least " << minimum << ".\n";
    }
}

bool readMoney(const std::string& prompt, double& value) {
    while (true) {
        std::string text;
        if (!readLine(prompt, text)) return false;
        std::istringstream input(text);
        char extra;
        if ((input >> value) && !(input >> extra) && value >= 0 &&
            value <= std::numeric_limits<double>::max()) return true;
        std::cout << "[Error] Enter a valid non-negative amount.\n";
    }
}

bool readText(const std::string& prompt, std::string& value, bool required = false) {
    while (true) {
        if (!readLine(prompt, value)) return false;
        if (!required || value.find_first_not_of(" \t\r\n") != std::string::npos) return true;
        std::cout << "[Error] This field cannot be empty.\n";
    }
}

void showError(const std::string& error) {
    std::cout << "[Error] " << error << "\n";
}

void showResult(bool success, const std::string& error, const std::string& message) {
    if (success) std::cout << "[Success] " << message << "\n";
    else showError(error);
}

void printProducts(const std::vector<Product>& products) {
    if (products.empty()) {
        std::cout << "No products found.\n";
        return;
    }
    std::cout << std::left << std::setw(5) << "ID" << std::setw(22) << "Product"
              << std::setw(18) << "Category" << std::right << std::setw(10) << "Buy"
              << std::setw(10) << "Sell" << std::setw(8) << "Stock"
              << std::setw(8) << "Min" << std::setw(9) << "Alert\n";
    for (std::size_t i = 0; i < products.size(); ++i) {
        const Product& p = products[i];
        const std::string alert = p.stockQuantity == 0 ? "OUT"
            : p.stockQuantity <= p.lowStockThreshold ? "LOW" : "";
        std::cout << std::left << std::setw(5) << p.productId
                  << std::setw(22) << p.productName.substr(0, 20)
                  << std::setw(18) << (p.categoryName.empty() ? "-" : p.categoryName.substr(0, 16))
                  << std::right << std::fixed << std::setprecision(2)
                  << std::setw(10) << p.purchasePrice << std::setw(10) << p.sellingPrice
                  << std::setw(8) << p.stockQuantity << std::setw(8) << p.lowStockThreshold
                  << std::setw(9) << alert << "\n";
    }
}

void printCategories(const std::vector<Category>& categories) {
    if (categories.empty()) {
        std::cout << "No categories found.\n";
        return;
    }
    for (std::size_t i = 0; i < categories.size(); ++i)
        std::cout << categories[i].categoryId << " - " << categories[i].categoryName << "\n";
}

void printSuppliers(const std::vector<Supplier>& suppliers) {
    if (suppliers.empty()) {
        std::cout << "No suppliers found.\n";
        return;
    }
    for (std::size_t i = 0; i < suppliers.size(); ++i) {
        const Supplier& s = suppliers[i];
        std::cout << s.supplierId << " - " << s.supplierName << " | " << s.phone
                  << " | " << s.email << " | " << s.address << "\n";
    }
}

bool chooseCategory(InventoryService& service, int& categoryId) {
    std::vector<Category> categories;
    std::string error;
    if (!service.listCategories(categories, error)) {
        showError(error);
        return false;
    }
    printCategories(categories);
    return readInteger("Category ID (0 for none): ", 0, categoryId);
}

bool readProductFields(InventoryService& service, Product& product) {
    if (!readText("Product name: ", product.productName, true) ||
        !chooseCategory(service, product.categoryId) ||
        !readText("Description: ", product.description) ||
        !readMoney("Purchase price: ", product.purchasePrice) ||
        !readMoney("Selling price: ", product.sellingPrice)) return false;
    return readInteger("Current stock quantity: ", 0, product.stockQuantity) &&
           readInteger("Low-stock threshold: ", 0, product.lowStockThreshold);
}

void productMenu(InventoryService& service) {
    while (!inputEnded) {
        std::cout << "\n--- Products ---\n"
                  << "1. Add  2. List  3. View by ID  4. Search  5. Update  6. Delete  0. Back\n";
        int choice;
        if (!readInteger("Choice: ", 0, choice)) return;
        std::string error;
        if (choice == 0) return;
        if (choice == 1) {
            Product product = {};
            if (!readProductFields(service, product)) return;
            showResult(service.addProduct(product, error), error, "Product added.");
        } else if (choice == 2) {
            std::vector<Product> products;
            if (service.listProducts(products, error)) printProducts(products); else showError(error);
        } else if (choice == 3) {
            int id;
            if (!readInteger("Product ID: ", 1, id)) return;
            Product product;
            if (service.findProduct(id, product, error)) {
                std::vector<Product> one(1, product);
                printProducts(one);
                std::cout << "Description: " << product.description << "\nCreated: "
                          << product.createdAt << "\nUpdated: " << product.updatedAt << "\n";
            } else showError(error);
        } else if (choice == 4) {
            std::string term;
            if (!readText("Search by product name or ID: ", term)) return;
            std::vector<Product> products;
            if (service.searchProducts(term, products, error)) printProducts(products); else showError(error);
        } else if (choice == 5) {
            int id;
            if (!readInteger("Product ID to update: ", 1, id)) return;
            Product product;
            if (!service.findProduct(id, product, error)) {
                showError(error);
                continue;
            }
            if (!readProductFields(service, product)) return;
            product.productId = id;
            showResult(service.updateProduct(product, error), error, "Product updated.");
        } else if (choice == 6) {
            int id;
            if (!readInteger("Product ID to delete: ", 1, id)) return;
            showResult(service.deleteProduct(id, error), error, "Product deleted.");
        } else {
            std::cout << "[Error] Choose a listed option.\n";
        }
    }
}

void categoryMenu(InventoryService& service) {
    while (!inputEnded) {
        std::cout << "\n--- Categories ---\n1. Add  2. List  3. Rename  4. Delete  0. Back\n";
        int choice;
        if (!readInteger("Choice: ", 0, choice)) return;
        if (choice == 0) return;
        std::string error;
        if (choice == 1) {
            std::string name;
            if (!readText("Category name: ", name, true)) return;
            showResult(service.addCategory(name, error), error, "Category added.");
        } else if (choice == 2) {
            std::vector<Category> categories;
            if (service.listCategories(categories, error)) printCategories(categories); else showError(error);
        } else if (choice == 3) {
            int id;
            std::string name;
            if (!readInteger("Category ID: ", 1, id) || !readText("New category name: ", name, true)) return;
            showResult(service.updateCategory(id, name, error), error, "Category updated.");
        } else if (choice == 4) {
            int id;
            if (!readInteger("Category ID to delete: ", 1, id)) return;
            showResult(service.deleteCategory(id, error), error, "Category deleted.");
        } else std::cout << "[Error] Choose a listed option.\n";
    }
}

bool readSupplierFields(Supplier& supplier) {
    return readText("Supplier name: ", supplier.supplierName, true) &&
           readText("Phone: ", supplier.phone) &&
           readText("Email: ", supplier.email) &&
           readText("Address: ", supplier.address);
}

void supplierMenu(InventoryService& service) {
    while (!inputEnded) {
        std::cout << "\n--- Suppliers ---\n1. Add  2. List  3. Search  4. Update  5. Delete  0. Back\n";
        int choice;
        if (!readInteger("Choice: ", 0, choice)) return;
        if (choice == 0) return;
        std::string error;
        if (choice == 1) {
            Supplier supplier = {};
            if (!readSupplierFields(supplier)) return;
            showResult(service.addSupplier(supplier, error), error, "Supplier added.");
        } else if (choice == 2) {
            std::vector<Supplier> suppliers;
            if (service.listSuppliers(suppliers, error)) printSuppliers(suppliers); else showError(error);
        } else if (choice == 3) {
            std::string term;
            if (!readText("Search by supplier name, phone, email or ID: ", term)) return;
            std::vector<Supplier> suppliers;
            if (service.searchSuppliers(term, suppliers, error)) printSuppliers(suppliers); else showError(error);
        } else if (choice == 4) {
            int id;
            if (!readInteger("Supplier ID to update: ", 1, id)) return;
            Supplier supplier = {};
            supplier.supplierId = id;
            if (!readSupplierFields(supplier)) return;
            showResult(service.updateSupplier(supplier, error), error, "Supplier updated.");
        } else if (choice == 5) {
            int id;
            if (!readInteger("Supplier ID to delete: ", 1, id)) return;
            showResult(service.deleteSupplier(id, error), error, "Supplier deleted.");
        } else std::cout << "[Error] Choose a listed option.\n";
    }
}

void purchaseMenu(InventoryService& service) {
    while (!inputEnded) {
        std::cout << "\n--- Purchases ---\n1. Record purchase  2. Purchase history  0. Back\n";
        int choice;
        if (!readInteger("Choice: ", 0, choice)) return;
        if (choice == 0) return;
        std::string error;
        if (choice == 1) {
            std::vector<Product> products;
            std::vector<Supplier> suppliers;
            if (!service.listProducts(products, error)) { showError(error); continue; }
            printProducts(products);
            int productId, supplierId, quantity;
            double price;
            if (!readInteger("Product ID: ", 1, productId)) return;
            if (!service.listSuppliers(suppliers, error)) { showError(error); continue; }
            printSuppliers(suppliers);
            if (!readInteger("Supplier ID: ", 1, supplierId) ||
                !readInteger("Quantity purchased: ", 1, quantity) ||
                !readMoney("Purchase price per unit: ", price)) return;
            showResult(service.recordPurchase(productId, supplierId, quantity, price, error),
                       error, "Purchase recorded and stock updated.");
        } else if (choice == 2) {
            std::vector<Purchase> purchases;
            if (!service.listPurchases(purchases, error)) { showError(error); continue; }
            if (purchases.empty()) std::cout << "No purchases found.\n";
            for (std::size_t i = 0; i < purchases.size(); ++i) {
                const Purchase& p = purchases[i];
                std::cout << "#" << p.purchaseId << " | " << p.purchaseDate << " | "
                          << p.productName << " from " << p.supplierName << " | "
                          << p.quantity << " x $" << std::fixed << std::setprecision(2)
                          << p.purchasePrice << " = $" << p.totalAmount << "\n";
            }
        } else std::cout << "[Error] Choose a listed option.\n";
    }
}

void stockMenu(InventoryService& service) {
    while (!inputEnded) {
        std::cout << "\n--- Stock ---\n"
                  << "1. View all  2. Low-stock only  3. Out-of-stock only\n"
                  << "4. Search products  0. Back\n";
        int choice;
        if (!readInteger("Choice: ", 0, choice)) return;
        if (choice == 0) return;
        std::string error;
        std::vector<Product> products;
        if (choice >= 1 && choice <= 3) {
            if (service.listStock(products, error, choice - 1)) printProducts(products);
            else showError(error);
        } else if (choice == 4) {
            std::string term;
            if (!readText("Search by product name or ID: ", term)) return;
            if (!service.searchProducts(term, products, error)) showError(error);
            else printProducts(products);
        } else std::cout << "[Error] Choose a listed option.\n";
    }
}

void report(InventoryService& service) {
    InventorySummary summary = {};
    std::string error;
    if (!service.getInventorySummary(summary, error)) {
        showError(error);
        return;
    }
    std::vector<Product> products;
    if (!service.listStock(products, error)) {
        showError(error);
        return;
    }
    std::cout << "\n--- Inventory Report ---\n"
              << "Product records: " << summary.totalProducts << "\n"
              << "Units in stock: " << summary.totalUnits << "\n"
              << "Low-stock products: " << summary.lowStockProducts << "\n"
              << "Out-of-stock products: " << summary.outOfStockProducts << "\n"
              << "Current inventory purchase value: $" << std::fixed << std::setprecision(2)
              << summary.inventoryPurchaseValue << "\n\nProduct-wise stock:\n";
    printProducts(products);
}

}  // namespace

int main() {
    InventoryService service;
    std::string error;
    if (!service.open(error)) {
        std::cerr << "[Database error] " << error << "\n";
        return EXIT_FAILURE;
    }

    while (!inputEnded) {
        std::cout << "\n=== DIGITAL INVENTORY: INVENTORY MODULE ===\n"
                  << "1. Products  2. Categories  3. Suppliers  4. Purchases\n"
                  << "5. Stock  6. Reports  0. Exit\n";
        int choice;
        if (!readInteger("Choice: ", 0, choice)) break;
        if (choice == 0) break;
        switch (choice) {
            case 1: productMenu(service); break;
            case 2: categoryMenu(service); break;
            case 3: supplierMenu(service); break;
            case 4: purchaseMenu(service); break;
            case 5: stockMenu(service); break;
            case 6: report(service); break;
            default: std::cout << "[Error] Choose a listed option.\n";
        }
    }
    return EXIT_SUCCESS;
}
