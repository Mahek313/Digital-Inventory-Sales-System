# Digital Inventory and Sales Management System

This repository contains separate console-based C++ modules that use the shared
SQLite database file `inventory.db`. The Inventory module does not change or
replace the Sales module.

## Inventory module (Windows / MinGW)

The Inventory module manages products, categories, suppliers, purchases, stock
alerts, and inventory reports. SQLite tables are created automatically when the
program first opens the database.

From the project directory, compile SQLite as C and then link it with the C++
module:

```powershell
gcc -c sqlite3.c -o sqlite3.o
g++ -std=c++17 -Wall -Wextra -pedantic InventoryMain.cpp InventoryService.cpp sqlite3.o -o inventory.exe
```

Run the program with:

```powershell
.\inventory.exe
```

Products can optionally be assigned to a category. A purchase records its
supplier, product, quantity, and unit cost in one transaction; the product's
stock and current purchase price are updated in that same transaction. The
report's inventory purchase value is the sum of each product's current purchase
price multiplied by its current stock. Low stock means a positive quantity at
or below the product's threshold; zero quantity is reported separately as out
of stock.

## Sales integration note

The existing Sales module stores `item_name`, `quantity`, `price_per_unit`, and
`total_amount` in its `sales` table. It has no `product_id` and does not decrement
Inventory stock. This implementation deliberately leaves `sales.cpp` unchanged.
Before linking sales to stock, the team should agree on a product-ID based sale
flow that validates available stock and writes the sale plus stock decrement in
a single SQLite transaction. Existing sales records remain as they are.
