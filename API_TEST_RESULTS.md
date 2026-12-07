# API verification results

Run on 2026-12-06 with Node.js v26.1.0 and npm 11.13.0, on branch `api-integration` based on `defa093ee09d7fcb09bdd7bcbfc6596166030182` (`origin/sales-module`).

## Results

- `npm install`: passed; 71 packages installed, npm reported 0 vulnerabilities.
- `npm start`: passed on port 3000. Startup logged the resolved database at `../Digital-Inventory-Sales-System/inventory.db` and allowed origin `http://localhost:5173`.
- Starting `src/server.js` with the workspace root as the terminal working directory also passed and resolved the same database path from the API project configuration.
- The full endpoint suite passed against a disposable copy: startup/path resolution, health, CORS preflight, all collection reads, product/category/supplier create/update/delete and validation, purchase creation and computed total, purchase stock increase, invalid purchase rollback, purchase date filtering, sale creation and computed total, stock decrement, oversell rejection with no extra sale, sales date-filter rejection, product deletion restriction, dashboard totals, report totals/date filter, `customer_name` rejection, and not-found JSON.
- A separate invalid-input pass also passed for blank category names, invalid supplier email, negative product/sale prices, zero purchase quantity, null supplier ID, malformed resource IDs, and impossible dates. Rejected purchase/sale bodies created no rows.
- Concurrent stock test passed against a fresh disposable copy: 10 simultaneous sales of one unit with 5 units available yielded 5 HTTP 201 responses and 5 HTTP 400 responses; final stock was 0 and the sale count was 5.
- On the disposable test database, the API SQLite connection reported `PRAGMA foreign_keys = 1`; `PRAGMA foreign_key_check` returned no rows; deleting a product referenced by a sale failed with a foreign-key constraint; the sales columns remained `sale_id`, `product_id`, `item_name`, `quantity`, `price_per_unit`, and `total_amount`.
- The original supplied database SHA-256 before and after implementation/testing was `033CC03891AE81158B736F884A248CA33DEF072A1FB63AB6AEC9001034D7B5F3`. Testing used only copies. Its schema was inspected and not changed.
- The protected C++ source/header and SQLite source/header files match the base commit. The pre-existing `README.md` modification in the `inventory-module` worktree was left untouched.
- `inventory.db` is ignored by Git. No database file is staged or tracked.

The temporary test databases and one-off test runners were removed after verification. No commit, push, merge, or pull request was created.
