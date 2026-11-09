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
        cout << "3. Manage Categories (Inventory Workflow)\n";
        cout << "4. Manage Suppliers (Inventory Workflow)\n";
        cout << "5. Record Purchase / Stock In (Inventory Workflow)\n";
        cout << "6. Record a New Sale (by Product ID)\n";
        cout << "7. View Sales History & Revenue\n";
        cout << "8. Exit\n";
        cout << "Enter choice (1-8): ";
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
                sqlite3* db = salesService.getDatabaseConnection();
                if (db) {
                    string name;
                    double sellingPrice;
                    int stock;
                    cout << "Enter Product Name: ";
                    getline(cin, name);
                    cout << "Enter Product Selling Price ($): ";
                    cin >> sellingPrice;
                    cout << "Enter Initial Stock Quantity: ";
                    cin >> stock;
                    cin.ignore(numeric_limits<streamsize>::max(), '\n');

                    // Blocker 3: Use actual schema columns product_name and selling_price
                    string insertSQL = "INSERT INTO products (product_name, selling_price, stock_quantity) VALUES (?, ?, ?);";
                    sqlite3_stmt* stmt = nullptr;
                    if (sqlite3_prepare_v2(db, insertSQL.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
                        sqlite3_bind_text(stmt, 1, name.c_str(), -1, SQLITE_TRANSIENT);
                        sqlite3_bind_double(stmt, 2, sellingPrice);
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
        // Ensure table exists just in case
        string createTable = "CREATE TABLE IF NOT EXISTS products ("
                             "product_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                             "product_name TEXT NOT NULL, "
                             "selling_price REAL NOT NULL, "
                             "stock_quantity INTEGER NOT NULL);";
        sqlite3_exec(db, createTable.c_str(), 0, 0, nullptr);

        string query = "SELECT product_id, product_name, selling_price, stock_quantity FROM products;";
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
            if (!found) cout << "No products found in inventory. Please add a product first (Option 1).\n";
            sqlite3_finalize(stmt);
        } else {
            cout << "[Error] Failed to query inventory: " << sqlite3_errmsg(db) << "\n";
        }
    }
    break;

            }
            case 3: {
                // Blocker 4: Categories Workflow integration
                sqlite3* db = salesService.getDatabaseConnection();
                if (db) {
                    string createCatTable = "CREATE TABLE IF NOT EXISTS categories (category_id INTEGER PRIMARY KEY AUTOINCREMENT, category_name TEXT NOT NULL);";
                    sqlite3_exec(db, createCatTable.c_str(), 0, 0, nullptr);
                    
                    string catName;
                    cout << "Enter Category Name to Add: ";
                    getline(cin, catName);
                    string insertCat = "INSERT INTO categories (category_name) VALUES (?);";
                    sqlite3_stmt* stmt = nullptr;
                    if (sqlite3_prepare_v2(db, insertCat.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
                        sqlite3_bind_text(stmt, 1, catName.c_str(), -1, SQLITE_TRANSIENT);
                        if (sqlite3_step(stmt) == SQLITE_DONE) {
                            cout << "[Success] Category added successfully.\n";
                        }
                        sqlite3_finalize(stmt);
                    }
                }
                break;
            }
            case 4: {
                // Blocker 4: Suppliers Workflow integration
                sqlite3* db = salesService.getDatabaseConnection();
                if (db) {
                    string createSupTable = "CREATE TABLE IF NOT EXISTS suppliers (supplier_id INTEGER PRIMARY KEY AUTOINCREMENT, supplier_name TEXT NOT NULL, contact TEXT);";
                    sqlite3_exec(db, createSupTable.c_str(), 0, 0, nullptr);
                    
                    string supName, contact;
                    cout << "Enter Supplier Name: ";
                    getline(cin, supName);
                    cout << "Enter Contact Info: ";
                    getline(cin, contact);
                    string insertSup = "INSERT INTO suppliers (supplier_name, contact) VALUES (?, ?);";
                    sqlite3_stmt* stmt = nullptr;
                    if (sqlite3_prepare_v2(db, insertSup.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
                        sqlite3_bind_text(stmt, 1, supName.c_str(), -1, SQLITE_TRANSIENT);
                        sqlite3_bind_text(stmt, 2, contact.c_str(), -1, SQLITE_TRANSIENT);
                        if (sqlite3_step(stmt) == SQLITE_DONE) {
                            cout << "[Success] Supplier added successfully.\n";
                        }
                        sqlite3_finalize(stmt);
                    }
                }
                break;
            }
            case 5: {
                // Blocker 4: Purchases Workflow integration (Stock In)
                sqlite3* db = salesService.getDatabaseConnection();
                if (db) {
                    int prodId, qty;
                    cout << "Enter Product ID to Restock: ";
                    cin >> prodId;
                    cout << "Enter Quantity to Add: ";
                    cin >> qty;
                    cin.ignore(numeric_limits<streamsize>::max(), '\n');

                    string restockSQL = "UPDATE products SET stock_quantity = stock_quantity + ? WHERE product_id = ?;";
                    sqlite3_stmt* stmt = nullptr;
                    if (sqlite3_prepare_v2(db, restockSQL.c_str(), -1, &stmt, nullptr) == SQLITE_OK) {
                        sqlite3_bind_int(stmt, 1, qty);
                        sqlite3_bind_int(stmt, 2, prodId);
                        if (sqlite3_step(stmt) == SQLITE_DONE && sqlite3_changes(db) > 0) {
                            cout << "[Success] Stock restocked successfully!\n";
                        } else {
                            cout << "[Error] Failed to restock. Check Product ID.\n";
                        }
                        sqlite3_finalize(stmt);
                    }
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
                cout << "Exiting application.\n";
                break;
            default:
                cout << "Invalid choice. Please enter a number between 1 and 8.\n";
        }
    } while (choice != 8);

    return 0;
}