#include <iostream>
#include <vector>
#include <string>
#include <iomanip>

using namespace std;

// Structure to represent a single sale transaction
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
    int nextId = 101; // Starting ID for sales

public:
    // Function to record a new sale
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
        
        // Calculate total amount
        item.totalAmount = item.quantity * item.pricePerUnit;
        
        salesRecords.push_back(item);
        cout << "\n[Success] Sale recorded successfully! Sale ID: " << item.saleId << "\n";
    }

    // Function to display all sales records
    void viewSalesHistory() {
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
                cout << "\nExiting Sales Module. Good luck with your mini-project!\n";
                break;
            default:
                cout << "\n[Error] Invalid choice. Please enter 1, 2, or 3.\n";
        }
    } while (choice != 3);

    return 0;
}