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
    cout << "8. Exit\n";
    cout << "Enter choice (1-8): ";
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
                string name;
                double purchasePrice, sellingPrice;
                int stock;
                cout << "Enter Product Name: ";
                getline(cin, name);
                cout << "Enter Purchase Price ($): ";
                cin >> purchasePrice;
                cout << "Enter Selling Price ($): ";
                cin >> sellingPrice;
                cout << "Enter Initial Stock Quantity: ";
                cin >> stock;
                cin.ignore(numeric_limits<streamsize>::max(), '\n');

                inventoryService.addProduct(name, purchasePrice, sellingPrice, stock);
                break;
            }
            case 2:
                inventoryService.viewInventory();
                break;
            case 3: {
                string catName;
                cout << "Enter Category Name to Add: ";
                getline(cin, catName);
                inventoryService.addCategory(catName);
                break;
            }
            case 4: {
                string name, phone, email, address;
                cout << "Enter Supplier Name: ";
                getline(cin, name);
                cout << "Enter Phone: ";
                getline(cin, phone);
                cout << "Enter Email: ";
                getline(cin, email);
                cout << "Enter Address: ";
                getline(cin, address);
                inventoryService.addSupplier(name, phone, email, address);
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

                inventoryService.restockProduct(prodId, qty, pPrice);
                break;
            }
            case 6:
                salesService.recordSale();
                break;
            case 7:
                salesService.viewSalesHistory();
                break;
            case 8:
                cout << "Exiting application.\n";
                break;
            default:
                cout << "Invalid choice. Please enter a number between 1 and 8.\n";
        }
    } while (choice != 8);

    return 0;
}