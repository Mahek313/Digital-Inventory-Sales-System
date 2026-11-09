#include <iostream>
#include <limits>
#include "InventoryService.h"
#include "SalesService.h"

using namespace std;

int main() {
    InventoryService inventoryService;
    SalesService salesService;

    int choice;

    do {
        cout << "\n=== UNIFIED INVENTORY & SALES MANAGEMENT SYSTEM ===\n";
        cout << "1. Add a Product to Inventory\n";
        cout << "2. View Inventory Products\n";
        cout << "3. Record a New Sale (by Product ID)\n";
        cout << "4. View Sales History & Revenue\n";
        cout << "5. Exit\n";
        cout << "Enter choice (1-5): ";
        cin >> choice;

        if (cin.fail()) {
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            choice = 0;
        } else {
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
        }

        switch (choice) {
            case 1: {
                // Quick helper to insert a test product directly into inventory for testing
                sqlite3* db = salesService.getDatabaseConnection();
                if (db) {
                    string name;
                    double price;
                    int stock;
                    cout << "Enter Product Name: ";
                    getline(cin, name);
                    cout << "Enter Product Price ($): ";
                    cin >> price;
                    cout << "Enter Initial Stock Quantity: ";
                    cin >> stock;
                    cin.ignore(numeric_limits<streamsize>::max(), '\n');

                    string insertSQL = "INSERT INTO products (name, price, stock_quantity) VALUES (?, ?, ?);";
                    sqlite3_stmt* stmt = nullptr;
                    if (sqlite3_prepare_v2(db, insertSQL.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
                        sqlite3_bind_text(stmt, 1, name.c_str(), -1, SQLITE_TRANSIENT);
                        sqlite3_bind_double(stmt, 2, price);
                        sqlite3_bind_int(stmt, 3, stock);
                        if (sqlite3_step(stmt) == SQLITE_DONE) {
                            cout << "[Success] Product added successfully with ID: " << sqlite3_last_insert_rowid(db) << "\n";
                        } else {
                            cout << "[Error] Failed to insert product.\n";
                        }
                        sqlite3_finalize(stmt);
                    }
                }
                break;
            }
            case 2: {
                sqlite3* db = salesService.getDatabaseConnection();
                if (db) {
                    string query = "SELECT product_id, name, price, stock_quantity FROM products;";
                    sqlite3_stmt* stmt = nullptr;
                    cout << "\n--- CURRENT INVENTORY ---\n";
                    if (sqlite3_prepare_v2(db, query.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
                        bool found = false;
                        while (sqlite3_step(stmt) == SQLITE_ROW) {
                            found = true;
                            cout << "ID: " << sqlite3_column_int(stmt, 0)
                                 << " | Name: " << sqlite3_column_text(stmt, 1)
                                 << " | Price: $" << sqlite3_column_double(stmt, 2)
                                 << " | Stock: " << sqlite3_column_int(stmt, 3) << "\n";
                        }
                        if (!found) cout << "No products found in inventory.\n";
                        sqlite3_finalize(stmt);
                    }
                }
                break;
            }
            case 3:
                salesService.recordSale();
                break;
            case 4:
                salesService.viewSalesHistory();
                break;
            case 5:
                cout << "Exiting application.\n";
                break;
            default:
                cout << "Invalid choice. Please enter a number between 1 and 5.\n";
        }
    } while (choice != 5);

    return 0;
}