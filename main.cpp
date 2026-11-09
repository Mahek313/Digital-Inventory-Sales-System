#include <iostream>
#include <limits>
#include "SalesService.h"

using namespace std;

int main() {
    SalesService salesService;
    int choice;

    do {
        cout << "\n=== SALES MODULE INTEGRATION TEST ===\n";
        cout << "1. Record a New Sale (by Product ID)\n";
        cout << "2. View Sales History & Revenue\n";
        cout << "3. Exit\n";
        cout << "Enter choice (1-3): ";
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
                salesService.recordSale();
                break;
            case 2:
                salesService.viewSalesHistory();
                break;
            case 3:
                cout << "Exiting test harness.\n";
                break;
            default:
                cout << "Invalid choice.\n";
        }
    } while (choice != 3);

    return 0;
}