# Digital Inventory Sales System

A collaborative, multi-module C++ inventory and sales management system powered by a self-contained SQLite database.

## 🛠️ Architecture & Database Strategy
- **Database:** SQLite3 (using amalgamation files `sqlite3.c` and `sqlite3.h`).
- **Zero External Dependencies:** No need to install heavy database software (like MySQL or PostgreSQL). Everything runs locally out of a shared SQLite file (`inventory.db`).
- **Team Synchronization:** All modules point to the same local `inventory.db` file to ensure seamless data sharing across the team.

---

## 🚀 Team Development Guide

### 1. Pull the Latest Code
Make sure you pull the latest branch updates before building:
```cmd
git pull origin sales-module


 2. Compilation Instructions (Windows / MinGW)

To compile the sales module with SQLite support, run the following commands in your terminal (ensuring sqlite3.c and sqlite3.h are in your root folder):

DOS
# Step 1: Compile the SQLite core engine (do this once)
gcc -c sqlite3.c -o sqlite3.o

# Step 2: Compile the sales module source code
g++ -c sales.cpp -o sales.o

# Step 3: Link everything together into an executable
g++ sales.o sqlite3.o -o sales

# Step 4: Run the application
sales.exe


Database Schema
Sales Table (sales)

Column Name	  Data Type 	Constraints	    Description
sale_id	      INTEGER	    PRIMARY KEY     AUTOINCREMENT	Unique identifier for each sale
item_name	   TEXT	        NOT NULL	    Name of the item sold
quantity	  INTEGER	   NOT NULL	        Quantity purchased
price_per_unit	REAL	    NOT NULL	    Price per individual unit
total_amount	REAL	   NOT NULL	          Calculated total (quantity × price)

⚠️ Important Guidelines for Contributors
Never commit binaries or databases: .db, .exe, and .o files are ignored via .gitignore to prevent repository clutter.

Local Execution: Each teammate's local executable will automatically initialize and read from inventory.db during runtime.


### Next Steps to Save & Push:
1. Press **`Ctrl + S`** in VS Code to save the file.
2. Run these commands in your terminal to update GitHub:
   ```cmd
   git add README.md
   git commit -m "Update README with clean Markdown formatting"
   git push origin sales-module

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
