# Digital Inventory API

Independent Express API for the existing SQLite inventory database. The API keeps the SQLite column names in returned rows and applies safe, additive migrations for optional product images and sales timestamps. Existing transaction data is retained; unknown historical sales dates remain `NULL`.

## Run locally

Requirements: Node.js 22.13 or newer (the API uses the built-in `node:sqlite` driver).

```sh
npm install
copy .env.example .env
npm run dev
```

For a normal run, use `npm start`. The server listens on `http://localhost:3000` by default. Set `PORT` to change the port. `DB_PATH` is resolved relative to this API project directory, even if Node is started from a different working directory. In this isolated worktree, `.env.example` points to `../Digital-Inventory-Sales-System/inventory.db`, the existing database in the C++ checkout. If the API is moved elsewhere, set `DB_PATH` to the supplied `inventory.db` location. The configured database must already exist and contain the five expected tables. The server logs the resolved database path at startup. Never point development tests at the original database; tests copy it to a disposable temporary file.

The default CORS origin is `http://localhost:5173`. Set `CORS_ORIGIN` to a comma-separated list of allowed origins if needed. Requests and responses use JSON.

## Response and errors

Successful responses use `{ "success": true, "data": ... }`; list endpoints put the returned rows in `data`. Row fields use the exact SQLite names. Create endpoints return HTTP 201, reads and updates return HTTP 200, and deletes return HTTP 200 with a `deleted` result.

Errors use this shape:

```json
{
  "success": false,
  "error": {
    "code": "INSUFFICIENT_STOCK",
    "message": "Insufficient stock available."
  }
}
```

Common status codes are 400 for invalid input or insufficient stock, 404 for a missing resource/route, 409 for a relationship conflict, and 500 for unexpected server errors. Unknown request fields are rejected. `customer_name` is unsupported and rejected.

## Endpoints

### Health

`GET /api/health` returns `{ "success": true, "data": { "status": "ok" } }`.

### Products

- `GET /api/products` — list products.
- `GET /api/products/:id` — retrieve one product.
- `POST /api/products` — create a product.
- `PUT /api/products/:id` — update one or more supplied fields (partial update semantics).
- `DELETE /api/products/:id` — delete a product if no sale references it.

Product fields:

```json
{
  "product_name": "Notebook",
  "purchase_price": 30,
  "selling_price": 45,
  "stock_quantity": 20,
  "category_id": 1,
  "supplier_id": 1,
  "threshold": 5,
  "reorder_quantity": 10,
  "notes": "A4 notebook",
  "image_url": "https://example.com/notebook.jpg"
}
```

For POST, required fields are `product_name`, `selling_price`, and `stock_quantity`. Optional fields are `purchase_price` (defaults to 0), `category_id` and `supplier_id` (default to 0, meaning unassigned), `threshold` (defaults to 5), `reorder_quantity` (defaults to 10), `notes` (defaults to null), and `image_url` (defaults to null). Image URLs must be valid HTTP or HTTPS URLs up to 2048 characters; null or an empty string clears the image. Names must be non-empty strings; prices must be finite non-negative numbers; stock, IDs, threshold, and reorder quantity must be non-negative whole numbers. A nonzero category or supplier ID must exist. POST returns HTTP 201 and the created SQLite row.

PUT accepts any non-empty subset of the same fields, validates supplied values, and returns HTTP 200 with the updated row. PUT returns 404 if the product does not exist. Product IDs in paths must be positive integers. DELETE returns 409 with `PRODUCT_HAS_SALES` if any sale references the product; otherwise it returns HTTP 200.

Example product response:

```json
{
  "success": true,
  "data": {
    "product_id": 1,
    "product_name": "Notebook",
    "purchase_price": 30,
    "selling_price": 45,
    "stock_quantity": 20,
    "category_id": 1,
    "supplier_id": 1,
    "threshold": 5,
    "reorder_quantity": 10,
    "notes": "A4 notebook",
    "image_url": "https://example.com/notebook.jpg"
  }
}
```

### Categories

- `GET /api/categories`
- `POST /api/categories`
- `PUT /api/categories/:id`
- `DELETE /api/categories/:id`

POST requires `{ "category_name": "Stationery" }`; the name must be a non-empty string up to 100 characters. It returns HTTP 201 and `{ "category_id": 1, "category_name": "Stationery" }` inside `data`. PUT requires a non-empty JSON object containing `category_name`, returns HTTP 200 with the updated row, and returns 404 for an unknown ID. DELETE returns HTTP 200 when removed, 404 for an unknown ID, or 409 (`CATEGORY_IN_USE`) if a product uses the category.

### Suppliers

- `GET /api/suppliers`
- `POST /api/suppliers`
- `PUT /api/suppliers/:id`
- `DELETE /api/suppliers/:id`

POST requires `supplier_name`; `phone`, `email`, and `address` are optional and default to null. Example:

```json
{ "supplier_name": "Campus Paper Co.", "phone": "555-0100", "email": "sales@example.com", "address": "Main Street" }
```

The name must be non-empty; email, if present, must have a basic valid email format. POST returns HTTP 201 with a supplier row. PUT accepts a non-empty subset of those fields and returns HTTP 200 with the updated row. DELETE returns HTTP 200 when removed, 404 for an unknown ID, or 409 (`SUPPLIER_IN_USE`) if a product or purchase references the supplier.

### Purchases

- `GET /api/purchases`
- `POST /api/purchases`

POST requires `product_id`, `quantity`, and `purchase_price`. `supplier_id` and `notes` are optional. `quantity` must be a positive whole number; `purchase_price` must be finite and non-negative; a provided supplier ID must exist. `notes` is a string or null. Example:

```json
{ "product_id": 1, "supplier_id": 1, "quantity": 10, "purchase_price": 30, "notes": "Stock replenishment" }
```

POST returns HTTP 201 and the purchase row, including computed `total_cost` and a backend-generated ISO 8601 UTC `timestamp`. Existing purchase timestamps are reused and left unchanged. The API calculates `total_cost` to two decimal places. Purchase creation runs in one `BEGIN IMMEDIATE` transaction: it inserts the purchase and increases product stock together, or rolls both operations back. The existing weighted-average product cost calculation is unchanged.

GET supports optional inclusive UTC calendar-day `from` and `to` filters in `YYYY-MM-DD` format. For example, `GET /api/purchases?from=2026-12-01&to=2026-12-06` includes all purchase timestamps dated December 1 through December 6. Either bound can be supplied alone. Invalid dates or `from` after `to` return HTTP 400. Rows with NULL timestamps are excluded when a date bound is used.

### Sales

- `GET /api/sales`
- `POST /api/sales`

POST requires `product_id`, `item_name`, `quantity`, and `price_per_unit`. IDs and quantity must be positive whole numbers; `item_name` must be non-empty; price must be finite and non-negative. Example:

```json
{ "product_id": 1, "item_name": "Notebook", "quantity": 2, "price_per_unit": 45 }
```

POST returns HTTP 201 with a row containing `sale_id`, `product_id`, `item_name`, `quantity`, `price_per_unit`, computed `total_amount` (rounded to two decimal places), and a backend-generated ISO 8601 UTC `timestamp`. Sale insertion and stock decrement are atomic. Stock is decremented conditionally inside an immediate transaction; if available stock is insufficient, the API returns HTTP 400 with `INSUFFICIENT_STOCK` and creates no sale.

GET returns all sales or accepts optional inclusive UTC calendar-day `from` and `to` filters in `YYYY-MM-DD` format. Date filters exclude NULL timestamps; historical sales stay NULL because their original dates are unknown. `customer_name` is not accepted or stored; the existing sales schema has no such column.

### Dashboard

`GET /api/dashboard` returns all-time database summaries:

```json
{
  "success": true,
  "data": {
    "total_products": 1,
    "total_categories": 1,
    "total_suppliers": 1,
    "total_sales_amount": 90,
    "total_purchase_amount": 300,
    "total_sales_quantity": 2,
    "low_stock_product_count": 0,
    "total_stock_units": 28,
    "stock_cost_value": 840,
    "stock_retail_value": 1260,
    "low_stock_products": [],
    "stock_summary": {
      "total_stock_units": 28,
      "stock_cost_value": 840,
      "stock_retail_value": 1260
    }
  }
}
```

The numerical values above are illustrative. Low stock means `stock_quantity <= threshold` (using 5 if the stored threshold is null). Stock values multiply current stock by the respective product prices.

### Reports

`GET /api/reports` returns sales, purchase, product, time-series, and current-stock analytics. Optional inclusive UTC calendar-day `from` and `to` dates use `YYYY-MM-DD` and filter both sales and purchases. For example: `GET /api/reports?from=2026-12-01&to=2026-12-06`. NULL-timestamp historical records remain in unfiltered totals, are excluded from filtered summaries, and never appear in date-grouped series. `unknown_timestamp_sales_count` and `unknown_timestamp_purchases_count` report how many records have no date.

Response shape:

```json
{
  "success": true,
  "data": {
    "date_filter": { "from": "2026-12-01", "to": "2026-12-06", "applies_to": "sales and purchases", "undated_records_excluded": true },
    "sales_summary": { "transaction_count": 1, "quantity": 2, "total_amount": 90 },
    "purchase_summary": { "transaction_count": 1, "quantity": 10, "total_cost": 300 },
    "product_sales_summary": [{ "product_id": 1, "product_name": "Notebook", "quantity_sold": 2, "sales_amount": 90, "sales_transactions": 1 }],
    "product_purchase_summary": [{ "product_id": 1, "product_name": "Notebook", "quantity_purchased": 10, "purchase_amount": 300, "purchase_transactions": 1 }],
    "top_selling_products": [{ "product_id": 1, "product_name": "Notebook", "quantity_sold": 2, "sales_amount": 90, "sales_transactions": 1 }],
    "frequently_purchased_products": [{ "product_id": 1, "product_name": "Notebook", "quantity_purchased": 10, "purchase_amount": 300, "purchase_transactions": 1 }],
    "time_series": {
      "daily": [{ "period": "2026-12-03", "sales_revenue": 90, "sales_transactions": 1, "sales_quantity": 2, "purchase_expenditure": 300, "purchase_transactions": 1, "purchase_quantity": 10 }],
      "weekly": [{ "period": "2026-W49", "sales_revenue": 90, "sales_transactions": 1, "sales_quantity": 2, "purchase_expenditure": 300, "purchase_transactions": 1, "purchase_quantity": 10 }],
      "monthly": [{ "period": "2026-12", "sales_revenue": 90, "sales_transactions": 1, "sales_quantity": 2, "purchase_expenditure": 300, "purchase_transactions": 1, "purchase_quantity": 10 }]
    },
    "unknown_timestamp_sales_count": 0,
    "unknown_timestamp_purchases_count": 0,
    "stock_summary": { "product_count": 1, "total_stock_units": 28, "stock_cost_value": 840, "stock_retail_value": 1260 },
    "low_stock_summary": { "product_count": 0, "products": [] }
  }
}
```

Counts and amounts above are illustrative. Each time-series row includes a `period`, sales revenue, purchase expenditure, transaction counts, and product quantities. Daily periods use `YYYY-MM-DD`, weekly periods use `YYYY-Www` with Monday-based weeks, and monthly periods use `YYYY-MM`. Reports only read transaction and stock data; they never recalculate or modify weighted-average costs.

### Notifications

- `GET /api/notifications` — current low-stock count, product details, and dashboard totals.
- `GET /api/notifications/stream` — Server-Sent Events (`notifications` event) with an initial snapshot and updates when the SQLite-backed inventory or transaction totals change. The backend polls the configured database while at least one browser is connected.

### Isolated business demo profiles

- `GET /api/business-profiles` — returns the existing workspace and the Grocery / Supermarket (default), Stationery / Bookshop, Hardware / Electrical Store, and Cosmetics / Beauty Store profiles, including demo load status.
- `GET /api/business-profiles/:profileId/demo-data` — returns the selected isolated profile's status and record counts.
- `POST /api/business-profiles/:profileId/demo-data` with `{"action":"load"}` — explicitly loads deterministic simulated data once. Repeated loads are idempotent.
- `POST /api/business-profiles/:profileId/demo-data` with `{"action":"reset"}` — resets and reloads only that profile's isolated demo database.
- Send `x-stockwise-business-profile: grocery|stationery|hardware|beauty` on normal API requests to use that profile's separate SQLite file. Omit it or send `existing` to use the configured workspace database. EventSource clients may select a demo profile with `?profile=grocery`.

Each simulated profile contains 32 products, 6 categories, 5 suppliers, 20 purchases, and 40 sales across a 90-day window, with 5 low-stock and 2 out-of-stock products. The profile databases are created separately under `data/demo-profiles/`; no profile is seeded at server startup. The frontend starts on Grocery / Supermarket and offers explicit Load and confirmed Reset actions under Settings.

## Database and transaction behaviour

Each SQLite connection enables `PRAGMA foreign_keys = ON`; the API uses a single Node process connection with a 5 second busy timeout. Startup applies additive, transactional migrations only when columns are missing: `categories.description`, `products.image_url`, `sales.timestamp`, and `purchases.timestamp`. Added image/date columns have no backfill, so existing products receive NULL image URLs and existing sales receive NULL dates. Purchases with an existing timestamp column are not altered. Purchases and sales use `BEGIN IMMEDIATE` transactions so stock changes and their corresponding transaction row commit or roll back together. Product deletion observes the existing sales foreign key and returns 409 instead of bypassing it.
