# Digital Inventory and Sales Management System

A C++11 console application for inventory, purchasing, and sales management.
The application uses the bundled SQLite amalgamation (`sqlite3.c` and
`sqlite3.h`) and shares an `inventory.db` file between the inventory and sales
services.

## Build (Windows / MinGW)

Run these commands from the project directory:

```powershell
gcc -std=c11 -O2 -c sqlite3.c -o sqlite3.o
g++ -std=c++11 -Wall -Wextra -pedantic main.cpp InventoryService.cpp SalesService.cpp sqlite3.o -o digital-inventory.exe
```

Run the application with:

```powershell
.\digital-inventory.exe
```

The database path is relative to the application's current working directory.
The services initialize and migrate the database when they open it. Use a
separate, disposable working directory when testing so an existing
`inventory.db` is not affected.

## Features

- Product, category, and supplier management.
- Product search, stock filtering, inventory summary, and purchase history.
- Transactional purchases that record the supplier, product, quantity, and
  unit cost while updating product stock.
- Product-ID based sales that validate available stock, record the sale, and
  decrease stock in the same SQLite transaction.
- Sales history and revenue reporting.
- SQLite foreign-key enforcement is enabled and verified on each service
  connection. The sales table created for a new database references products.
- Inventory schema initialization includes migrations and backfills for
  supported legacy product and purchase columns.

The repository does not currently include an automated test suite.
