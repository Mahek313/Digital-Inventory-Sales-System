#include <iostream>
#include <vector>
#include <string>
#include <iomanip>
#include <fstream>
#include <sstream> // Required for safely parsing text lines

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

    // Save all records cleanly to disk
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

    // Load records safely using stringstream (No more parser glitches!)
    void loadFromFile() {
        ifstream inFile("sales_data.txt");
        if (!inFile) return; // If file doesn't exist yet, exit quietly

        salesRecords.clear();
        string line;

        // Read the file line by line
        while (getline(inFile, line)) {
            if (line.empty()) continue;

            stringstream ss(line);
            string idStr, name, qtyStr, priceStr, totalStr;

            // Extract each piece separated by a comma
            getline(ss, idStr, ',');
            getline(ss, name, ',');
            getline(ss, qtyStr, ',');
            getline(ss, priceStr, ',');
            getline(ss, totalStr, ',');

            SaleItem sale;
            sale.saleId = stoi(idStr);         // Convert string to integer
            sale.itemName = name;
            sale.quantity = stoi(qtyStr);      // Convert string to integer
            sale.pricePerUnit = stod(priceStr); // Convert string to double (decimal)
            sale.totalAmount = stod(totalStr); // Convert string to double (decimal)

            salesRecords.push_back(sale);
            nextId = sale.saleId + 1; // Keep track of the next unique ID
        }
        inFile.close();
    }

public:
    SalesModule() {
        loadFromFile(); // Automatically load past sales when app starts!
    }

    void recordSale() {
        SaleItem item;
        item.saleId = nextId++;
        
        cout << "\n--- Record New Sale ---\n";
        cout << "Enter Item Name: ";
        cin.ignore();
        getline(cin, item.itemName);
        
        cout << "Enter Quantity Sold: ";
        cin >> item.quantity;
        
        cout << "Enter Price Per Unit: ";
        cin >> item.pricePerUnit;
        
        item.totalAmount = item.quantity * item.pricePerUnit;
        
        salesRecords.push_back(item);
        saveToFile(); // Save immediately to disk
        
        cout << "\n[Success] Sale recorded and safely stored! Sale ID: " << item.saleId << "\n";
    }

    void viewSalesHistory() {
        loadFromFile(); // Refresh data from file before viewing
        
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
        cout << "=========================================\n";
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
        cout << "Enter your choice (1-3): ";
        cin >> choice;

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