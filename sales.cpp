#include <iostream>
#include <vector>
#include <string>
#include <iomanip>
#include <fstream>
#include <sstream>
#include <limits> // Required for numeric_limits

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
    vector<SaleItem> salesRecords;
    int nextId = 101;

    // HELPER: Safely get a valid positive integer from the user (Anti-Crash)
    int getValidInt(const string& prompt) {
        int value;
        while (true) {
            cout << prompt;
            cin >> value;
            
            // Check if user entered non-numbers or negative numbers
            if (cin.fail() || value <= 0) {
                cin.clear(); // Clear the error flag
                cin.ignore(numeric_limits<streamsize>::max(), '\n'); // Discard bad input
                cout << "[Error] Invalid input. Please enter a valid positive number.\n";
            } else {
                cin.ignore(numeric_limits<streamsize>::max(), '\n'); // Clear trailing newline
                return value;
            }
        }
    }

    // HELPER: Safely get a valid positive decimal/price from the user (Anti-Crash)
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

    void saveToFile() {
        ofstream outFile("sales_data.txt");
        for (const auto& sale : salesRecords) {
            outFile << sale.saleId << "," 
                    << sale.itemName << "," 
                    << sale.quantity << "," 
                    << sale.pricePerUnit << "," 
                    << sale.totalAmount << "\n";
        }
        outFile.close();
    }

    void loadFromFile() {
        ifstream inFile("sales_data.txt");
        if (!inFile) return;

        salesRecords.clear();
        string line;

        while (getline(inFile, line)) {
            if (line.empty()) continue;

            stringstream ss(line);
            string idStr, name, qtyStr, priceStr, totalStr;

            getline(ss, idStr, ',');
            getline(ss, name, ',');
            getline(ss, qtyStr, ',');
            getline(ss, priceStr, ',');
            getline(ss, totalStr, ',');

            SaleItem sale;
            sale.saleId = stoi(idStr);
            sale.itemName = name;
            sale.quantity = stoi(qtyStr);
            sale.pricePerUnit = stod(priceStr);
            sale.totalAmount = stod(totalStr);

            salesRecords.push_back(sale);
            nextId = sale.saleId + 1;
        }
        inFile.close();
    }

public:
    SalesModule() {
        loadFromFile();
    }

    void recordSale() {
        SaleItem item;
        item.saleId = nextId++;
        
        cout << "\n--- Record New Sale ---\n";
        cout << "Enter Item Name: ";
        getline(cin, item.itemName);
        
        // Use our bulletproof input validators!
        item.quantity = getValidInt("Enter Quantity Sold: ");
        item.pricePerUnit = getValidDouble("Enter Price Per Unit ($): ");
        
        item.totalAmount = item.quantity * item.pricePerUnit;
        
        salesRecords.push_back(item);
        saveToFile();
        
        cout << "\n[Success] Sale recorded and safely stored! Sale ID: " << item.saleId << "\n";
    }

    void viewSalesHistory() {
        loadFromFile();
        
        if (salesRecords.empty()) {
            cout << "\n[Info] No sales records found yet.\n";
            return;
        }

        cout << "\n=========================================\n";
        cout << "          SALES HISTORY REPORT           \n";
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
        cout << "========================================= \n";
    }
};

int main() {
    SalesModule sm;
    int choice;

    do {
        cout << "\n=== DIGITAL INVENTORY: SALES MODULE ===\n";
        cout << "1. Record a New Sale\n";
        cout << "2. View Sales History & Revenue\n";
        cout << "3. Exit\n";
        
        // Validate main menu choice as well!
        cout << "Enter your choice (1-3): ";
        cin >> choice;
        
        if (cin.fail()) {
            cin.clear();
            cin.ignore(numeric_limits<streamsize>::max(), '\n');
            choice = 0; // force default error branch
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
                cout << "\nExiting Sales Module. Data is safely stored!\n";
                break;
            default:
                cout << "\n[Error] Invalid choice. Please enter 1, 2, or 3.\n";
        }
    } while (choice != 3);

    return 0;
}