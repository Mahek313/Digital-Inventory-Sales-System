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

The Express API tests use a disposable copy of the configured SQLite database. Run them from the project root with `npm test`; they never write to the configured source database. The frontend checks are `npm run lint` and `npm run build` from `frontend/`.
## StockWise development startup

From the project root in PowerShell, run

```powershell
.\start-dev.ps1
```

The script reuses this project's running services and opens separate PowerShell windows for missing services. It waits for the API health response and checks the frontend and its API proxy before printing the URLs. Open http://127.0.0.1:5173.

If another application occupies a port, the script reports the available process details and stops without terminating anything. Choose another frontend port with `.\start-dev.ps1 -FrontendPort 5174`. Set `PORT` in the root `.env` to change the backend port. Restart the StockWise frontend if its proxy targets the old port.

New backend launches use a persistent SQLite development copy at `data/stockwise-dev.sqlite`. The first launch copies the configured source database. Later launches reuse the development copy without overwriting it. Pass `-DatabasePath C:\path\to\source.db` to select a different source for the first copy. Set `STOCKWISE_DEV_DATABASE` to select a different destination. A reused backend keeps its current database.

Stop services with Ctrl+C in their respective windows. Startup logs are written to the temporary directory shown in errors. Use `.\start-dev.ps1 -InspectOnly` to inspect service decisions without starting anything.

Manual startup uses `npm start` in the root and `npm run dev --prefix frontend` in a second terminal. For the same database protection, first run `node scripts/prepare-dev-db.js` and set `$env:DB_PATH` to the path it prints before starting the backend. Check http://127.0.0.1:5173/api/health for the proxied response.

Run `node scripts/test-startup.js` to exercise startup and reuse with disposable databases and local test services. The test services close themselves after each scenario.

The frontend uses relative `/api` requests. Vite forwards them to the backend port from the root environment. For production, build with `npm run build --prefix frontend` and serve the frontend with a host that forwards `/api` to the Express server. If the API has a separate origin, set `VITE_API_BASE_URL` to its full API base URL before building. Vite preview also proxies `/api` using the root port.
