#include <iostream>
#include <vector>
#include <string>
#include <iomanip>
#include <limits>
#include "sqlite3.h" // Include SQLite header

using namespace std;

struct SaleItem {
    int saleId;
    string itemName;
    int quantity;
    double pricePerUnit;
    double totalAmount;
};

class SalesModule {
private:
    sqlite3* db;

    // Helper: Safely get a valid positive integer
    int getValidInt(const string& prompt) {
        int value;
        while (true) {
            cout << prompt;
            cin >> value;
            if (cin.fail() || value <= 0) {
                cin.clear();
                cin.ignore(numeric_limits<streamsize>::max(), '\n');
                cout << "[Error] Invalid input. Please enter a valid positive number.\n";
            } else {
                cin.ignore(numeric_limits<streamsize>::max(), '\n');
                return value;
            }
        }
    }

    // Helper: Safely get a valid price decimal
    double getValidDouble(const string& prompt) {
        double value;
        while (true) {
            cout << prompt;
            cin >> value;
            if (cin.fail() || value < 0) {
                cin.clear();
                cin.ignore(numeric_limits<streamsize>::max(), '\n');
                cout << "[Error] Invalid input. Please enter a valid price amount.\n";
            } else {
                cin.ignore(numeric_limits<streamsize>::max(), '\n');
                return value;
            }
        }
    }

    // Initialize database connection and create table if it doesn't exist
    void initDatabase() {
        int rc = sqlite3_open("inventory.db", &db);
        if (rc) {
            cout << "[Error] Can't open database: " << sqlite3_errmsg(db) << endl;
            return;
        }

        // Create SQL table for sales
        string sql = "CREATE TABLE IF NOT EXISTS sales ("
                     "sale_id INTEGER PRIMARY KEY AUTOINCREMENT, "
                     "item_name TEXT NOT NULL, "
                     "quantity INTEGER NOT NULL, "
                     "price_per_unit REAL NOT NULL, "
                     "total_amount REAL NOT NULL);";
        
        char* errMsg = nullptr;
        rc = sqlite3_exec(db, sql.c_str(), 0, 0, &errMsg);
        if (rc != SQLITE_OK) {
            cout << "[SQL Error] " << errMsg << endl;
            sqlite3_free(errMsg);
        }
    }

public:
    SalesModule() {
        initDatabase();
    }

    ~SalesModule() {
        if (db) {
            sqlite3_close(db); // Cleanly close database connection on exit
        }
    }

    void recordSale() {
        string itemName;
        cout << "\n--- Record New Sale ---\n";
        cout << "Enter Item Name: ";
        getline(cin, itemName);

        int quantity = getValidInt("Enter Quantity Sold: ");
        double pricePerUnit = getValidDouble("Enter Price Per Unit ($): ");
        double totalAmount = quantity * pricePerUnit;

        // Use parameterized SQL query to insert data safely (prevents SQL injection)
        string sql = "INSERT INTO sales (item_name, quantity, price_per_unit, total_amount) VALUES (?, ?, ?, ?);";
        sqlite3_stmt* stmt;
        
        int rc = sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr);
        if (rc != SQLITE_OK) {
            cout << "[Error] Failed to prepare statement: " << sqlite3_errmsg(db) << "\n";
            return;
        }

        // Bind C++ variables to SQL query question marks (?)
        sqlite3_bind_text(stmt, 1, itemName.c_str(), -1, SQLITE_TRANSIENT);
        sqlite3_bind_int(stmt, 2, quantity);
        sqlite3_bind_double(stmt, 3, pricePerUnit);
        sqlite3_bind_double(stmt, 4, totalAmount);

        rc = sqlite3_step(stmt);
        if (rc == SQLITE_DONE) {
            int sqliteId = static_cast<int>(sqlite3_last_insert_rowid(db));
            cout << "\n[Success] Sale recorded in SQLite database! Sale ID: " << sqliteId << "\n";
        } else {
            cout << "[Error] Could not insert sale into database.\n";
        }

        sqlite3_finalize(stmt); // Free statement memory
    }

    void viewSalesHistory() {
        vector<SaleItem> salesRecords;
        string sql = "SELECT sale_id, item_name, quantity, price_per_unit, total_amount FROM sales;";
        sqlite3_stmt* stmt;

        int rc = sqlite3_prepare_v2(db, sql.c_str(), -1, &stmt, nullptr);
        if (rc != SQLITE_OK) {
            cout << "[Error] Failed to fetch sales history: " << sqlite3_errmsg(db) << "\n";
            return;
        }

        // Loop through all rows returned by the SQL query
        while (sqlite3_step(stmt) == SQLITE_ROW) {
            SaleItem sale;
            sale.saleId = sqlite3_column_int(stmt, 0);
            sale.itemName = reinterpret_cast<const char*>(sqlite3_column_text(stmt, 1));
            sale.quantity = sqlite3_column_int(stmt, 2);
            sale.pricePerUnit = sqlite3_column_double(stmt, 3);
            sale.totalAmount = sqlite3_column_double(stmt, 4);
            salesRecords.push_back(sale);
        }
        sqlite3_finalize(stmt);

        if (salesRecords.empty()) {
            cout << "\n[Info] No sales records found in database.\n";
            return;
        }

        cout << "\n=========================================\n";
        cout << "      SALES HISTORY REPORT (SQLite)      \n";
        cout << "=========================================\n";
        cout << left << setw(10) << "Sale ID" 
             << setw(15) << "Item Name" 
             << setw(10) << "Qty" 
             << setw(10) << "Price" 
             << setw(12) << "Total" << endl;
        cout << "-----------------------------------------\n";

        double totalRevenue = 0.0;
        for (const auto& sale : salesRecords) {
            cout << left << setw(10) << sale.saleId 
                 << setw(15) << sale.itemName 
                 << setw(10) << sale.quantity 
                 << setw(10) << sale.pricePerUnit 
                 << setw(12) << fixed << setprecision(2) << sale.totalAmount << endl;
            totalRevenue += sale.totalAmount;
        }
        cout << "-----------------------------------------\n";
        cout << "Total Revenue Generated: $" << fixed << setprecision(2) << totalRevenue << "\n";
        cout << "=========================================\n";
    }
};

int main() {
    SalesModule sm;
    int choice;

    do {
        cout << "\n=== DIGITAL INVENTORY: SALES MODULE (SQLITE) ===\n";
        cout << "1. Record a New Sale\n";
        cout << "2. View Sales History & Revenue\n";
        cout << "3. Exit\n";
        
        cout << "Enter your choice (1-3): ";
        cin >> choice;
        
        if (cin.fail()) {
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            choice = 0;
        } else {
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
        }

        switch (choice) {
            case 1:
                sm.recordSale();
                break;
            case 2:
                sm.viewSalesHistory();
                break;
            case 3:
                cout << "\nExiting Sales Module. Database safely saved in inventory.db!\n";
                break;
            default:
                cout << "\n[Error] Invalid choice. Please enter 1, 2, or 3.\n";
        }
    } while (choice != 3);

    return 0;
}