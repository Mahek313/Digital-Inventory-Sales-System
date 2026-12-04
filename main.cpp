#include <iostream>
#include <limits>
#include "InventoryService.h"
#include "SalesService.h"

using namespace std;

void displayMenu() {
    cout << "\n=== UNIFIED INVENTORY & SALES MANAGEMENT SYSTEM ===\n";
    cout << "1. Add a Product to Inventory\n";
    cout << "2. View Inventory Products\n";
    cout << "3. Manage Categories (Inventory Workflow)\n";
    cout << "4. Manage Suppliers (Inventory Workflow)\n";
    cout << "5. Record Purchase / Stock In (Inventory Workflow)\n";
    cout << "6. Record a New Sale (by Product ID)\n";
    cout << "7. View Sales History & Revenue\n";
    cout << "8. View Inventory Summary & Low Stock\n";
    cout << "9. Exit\n";
    cout << "Enter choice (1-9): ";
}

int main() {
    InventoryService inventoryService;
    SalesService salesService;

    int choice;
    do {
        displayMenu();
        if (!(cin >> choice)) {
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            choice = 0;
            continue;
        }
        cin.ignore(numeric_limits<streamsize>::max(), '\n');

        switch (choice) {
            case 1: {
                Product p = {};
                p.categoryId = 0;
                p.supplierId = 0;
                p.threshold = 5;
                p.reorderQuantity = 10;

                cout << "Enter Product Name: ";
                getline(cin, p.productName);

                cout << "Enter Purchase Price ($): ";
                bool validInput = static_cast<bool>(cin >> p.purchasePrice);
                if (validInput) {
                    cout << "Enter Selling Price ($): ";
                    validInput = static_cast<bool>(cin >> p.sellingPrice);
                }
                if (validInput) {
                    cout << "Enter Initial Stock Quantity: ";
                    validInput = static_cast<bool>(cin >> p.stockQuantity);
                }
                if (!validInput) {
                    cin.clear();
                    cin.ignore(numeric_limits<streamsize>::max(), '\n');
                    cout << "[Error] Invalid numeric input. Product was not added.\n";
                    break;
                }
                cin.ignore(numeric_limits<streamsize>::max(), '\n');

                string err;
                if (inventoryService.addProduct(p, err)) {
                    cout << "[Success] Product added successfully!\n";
                } else {
                    cout << "[Error] " << err << "\n";
                }
                break;
            }
            case 2:
                inventoryService.viewInventory();
                break;
            case 3: {
                string catName, err;
                cout << "Enter Category Name to Add: ";
                getline(cin, catName);
                if (inventoryService.addCategory(catName, err)) {
                    cout << "[Success] Category added successfully.\n";
                } else {
                    cout << "[Error] " << err << "\n";
                }
                break;
            }
            case 4: {
                string name, phone, email, address, err;
                cout << "Enter Supplier Name: ";
                getline(cin, name);
                cout << "Enter Phone: ";
                getline(cin, phone);
                cout << "Enter Email: ";
                getline(cin, email);
                cout << "Enter Address: ";
                getline(cin, address);
                if (inventoryService.addSupplier(name, phone, email, address, err)) {
                    cout << "[Success] Supplier added successfully.\n";
                } else {
                    cout << "[Error] " << err << "\n";
                }
                break;
            }
            case 5: {
                int prodId, qty;
                double pPrice;
                cout << "Enter Product ID to Restock: ";
                cin >> prodId;
                cout << "Enter Quantity to Add: ";
                cin >> qty;
                cout << "Enter Purchase Price per Unit ($): ";
                cin >> pPrice;
                cin.ignore(numeric_limits<streamsize>::max(), '\n');

                string err;
                if (inventoryService.recordPurchase(prodId, qty, pPrice, err)) {
                    cout << "[Success] Stock restocked and purchase recorded in transaction!\n";
                } else {
                    cout << "[Error] " << err << "\n";
                }
                break;
            }
            case 6:
                salesService.recordSale();
                break;
            case 7:
                salesService.viewSalesHistory();
                break;
            case 8:
                inventoryService.getInventorySummary();
                inventoryService.filterStock(5); // Low stock threshold example
                break;
            case 9:
                cout << "Exiting application.\n";
                break;
            default:
                cout << "Invalid choice. Please enter a number between 1 and 9.\n";
        }
    } while (choice != 9);

    return 0;
}