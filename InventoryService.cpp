#include "InventoryService.h"

#include <cmath>
#include <limits>

namespace {

bool prepare(sqlite3* db, const std::string& sql, sqlite3_stmt*& statement,
             std::string& error) {
    const int result = sqlite3_prepare_v2(db, sql.c_str(), -1, &statement, NULL);
    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool finishWrite(sqlite3* db, sqlite3_stmt* statement, std::string& error) {
    const int result = sqlite3_step(statement);
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

std::string columnText(sqlite3_stmt* statement, int column) {
    const unsigned char* text = sqlite3_column_text(statement, column);
    return text == NULL ? std::string() : reinterpret_cast<const char*>(text);
}

void readProduct(sqlite3_stmt* statement, Product& product) {
    product.productId = sqlite3_column_int(statement, 0);
    product.productName = columnText(statement, 1);
    product.categoryId = sqlite3_column_int(statement, 2);
    product.categoryName = columnText(statement, 3);
    product.description = columnText(statement, 4);
    product.purchasePrice = sqlite3_column_double(statement, 5);
    product.sellingPrice = sqlite3_column_double(statement, 6);
    product.stockQuantity = sqlite3_column_int(statement, 7);
    product.lowStockThreshold = sqlite3_column_int(statement, 8);
    product.createdAt = columnText(statement, 9);
    product.updatedAt = columnText(statement, 10);
}

bool validProduct(const Product& product, std::string& error) {
    if (product.productName.find_first_not_of(" \t\r\n") == std::string::npos) {
        error = "Product name cannot be empty.";
    } else if (product.purchasePrice < 0 || !std::isfinite(product.purchasePrice) ||
               product.sellingPrice < 0 || !std::isfinite(product.sellingPrice)) {
        error = "Prices must be finite and cannot be negative.";
    } else if (product.stockQuantity < 0 || product.lowStockThreshold < 0) {
        error = "Stock and low-stock threshold cannot be negative.";
    } else {
        return true;
    }
    return false;
}

bool validName(const std::string& name, const std::string& kind, std::string& error) {
    if (name.find_first_not_of(" \t\r\n") == std::string::npos) {
        error = kind + " name cannot be empty.";
        return false;
    }
    return true;
}

const char* productSelect =
    "SELECT p.product_id, p.product_name, COALESCE(p.category_id, 0), "
    "COALESCE(c.category_name, ''), p.description, p.purchase_price, "
    "p.selling_price, p.stock_quantity, p.low_stock_threshold, "
    "p.created_at, p.updated_at "
    "FROM products p LEFT JOIN categories c ON c.category_id = p.category_id ";

}  // namespace

InventoryService::InventoryService() : db(NULL) {}

InventoryService::~InventoryService() {
    if (db != NULL) {
        sqlite3_close(db);
    }
}

bool InventoryService::open(std::string& error) {
    if (sqlite3_open("inventory.db", &db) != SQLITE_OK) {
        error = db == NULL ? "Could not open inventory.db." : sqlite3_errmsg(db);
        if (db != NULL) {
            sqlite3_close(db);
            db = NULL;
        }
        return false;
    }

    char* message = NULL;
    if (sqlite3_exec(db, "PRAGMA foreign_keys = ON;", NULL, NULL, &message) != SQLITE_OK) {
        error = message == NULL ? sqlite3_errmsg(db) : message;
        sqlite3_free(message);
        return false;
    }

    const char* schema =
        "CREATE TABLE IF NOT EXISTS categories ("
        " category_id INTEGER PRIMARY KEY AUTOINCREMENT,"
        " category_name TEXT NOT NULL COLLATE NOCASE UNIQUE"
        ");"
        "CREATE TABLE IF NOT EXISTS suppliers ("
        " supplier_id INTEGER PRIMARY KEY AUTOINCREMENT,"
        " supplier_name TEXT NOT NULL,"
        " phone TEXT NOT NULL DEFAULT '',"
        " email TEXT NOT NULL DEFAULT '',"
        " address TEXT NOT NULL DEFAULT ''"
        ");"
        "CREATE TABLE IF NOT EXISTS products ("
        " product_id INTEGER PRIMARY KEY AUTOINCREMENT,"
        " product_name TEXT NOT NULL,"
        " category_id INTEGER,"
        " description TEXT NOT NULL DEFAULT '',"
        " purchase_price REAL NOT NULL CHECK (purchase_price >= 0),"
        " selling_price REAL NOT NULL CHECK (selling_price >= 0),"
        " stock_quantity INTEGER NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),"
        " low_stock_threshold INTEGER NOT NULL DEFAULT 5 CHECK (low_stock_threshold >= 0),"
        " created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,"
        " updated_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,"
        " FOREIGN KEY (category_id) REFERENCES categories(category_id) ON DELETE RESTRICT"
        ");"
        "CREATE TABLE IF NOT EXISTS purchases ("
        " purchase_id INTEGER PRIMARY KEY AUTOINCREMENT,"
        " product_id INTEGER NOT NULL,"
        " supplier_id INTEGER NOT NULL,"
        " quantity INTEGER NOT NULL CHECK (quantity > 0),"
        " purchase_price REAL NOT NULL CHECK (purchase_price >= 0),"
        " total_amount REAL NOT NULL CHECK (total_amount >= 0),"
        " purchase_date TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP,"
        " FOREIGN KEY (product_id) REFERENCES products(product_id) ON DELETE RESTRICT,"
        " FOREIGN KEY (supplier_id) REFERENCES suppliers(supplier_id) ON DELETE RESTRICT"
        ");"
        "CREATE INDEX IF NOT EXISTS idx_products_name ON products(product_name);"
        "CREATE INDEX IF NOT EXISTS idx_products_category ON products(category_id);"
        "CREATE INDEX IF NOT EXISTS idx_purchases_product ON purchases(product_id);"
        "CREATE INDEX IF NOT EXISTS idx_purchases_supplier ON purchases(supplier_id);";

    message = NULL;
    if (sqlite3_exec(db, schema, NULL, NULL, &message) != SQLITE_OK) {
        error = message == NULL ? sqlite3_errmsg(db) : message;
        sqlite3_free(message);
        return false;
    }
    return true;
}

bool InventoryService::addProduct(const Product& product, std::string& error) {
    if (!validProduct(product, error)) return false;
    sqlite3_stmt* statement = NULL;
    if (!prepare(db,
        "INSERT INTO products (product_name, category_id, description, purchase_price, "
        "selling_price, stock_quantity, low_stock_threshold) VALUES (?, ?, ?, ?, ?, ?, ?);",
        statement, error)) return false;
    sqlite3_bind_text(statement, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT);
    if (product.categoryId > 0) sqlite3_bind_int(statement, 2, product.categoryId);
    else sqlite3_bind_null(statement, 2);
    sqlite3_bind_text(statement, 3, product.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(statement, 4, product.purchasePrice);
    sqlite3_bind_double(statement, 5, product.sellingPrice);
    sqlite3_bind_int(statement, 6, product.stockQuantity);
    sqlite3_bind_int(statement, 7, product.lowStockThreshold);
    return finishWrite(db, statement, error);
}

bool InventoryService::listProducts(std::vector<Product>& products, std::string& error) {
    sqlite3_stmt* statement = NULL;
    const std::string sql = std::string(productSelect) + "ORDER BY p.product_id;";
    if (!prepare(db, sql, statement, error)) return false;
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Product product;
        readProduct(statement, product);
        products.push_back(product);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool InventoryService::findProduct(int productId, Product& product, std::string& error) {
    sqlite3_stmt* statement = NULL;
    const std::string sql = std::string(productSelect) + "WHERE p.product_id = ?;";
    if (!prepare(db, sql, statement, error)) return false;
    sqlite3_bind_int(statement, 1, productId);
    const int result = sqlite3_step(statement);
    if (result == SQLITE_ROW) {
        readProduct(statement, product);
        sqlite3_finalize(statement);
        return true;
    }
    error = result == SQLITE_DONE ? "Product not found." : sqlite3_errmsg(db);
    sqlite3_finalize(statement);
    return false;
}

bool InventoryService::searchProducts(const std::string& term,
                                      std::vector<Product>& products, std::string& error) {
    sqlite3_stmt* statement = NULL;
    const std::string sql = std::string(productSelect) +
        "WHERE CAST(p.product_id AS TEXT) = ? OR p.product_name LIKE ? COLLATE NOCASE "
        "ORDER BY p.product_id;";
    if (!prepare(db, sql, statement, error)) return false;
    const std::string pattern = "%" + term + "%";
    sqlite3_bind_text(statement, 1, term.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 2, pattern.c_str(), -1, SQLITE_TRANSIENT);
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Product product;
        readProduct(statement, product);
        products.push_back(product);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool InventoryService::updateProduct(const Product& product, std::string& error) {
    if (!validProduct(product, error)) return false;
    sqlite3_stmt* statement = NULL;
    if (!prepare(db,
        "UPDATE products SET product_name = ?, category_id = ?, description = ?, "
        "purchase_price = ?, selling_price = ?, stock_quantity = ?, "
        "low_stock_threshold = ?, updated_at = CURRENT_TIMESTAMP WHERE product_id = ?;",
        statement, error)) return false;
    sqlite3_bind_text(statement, 1, product.productName.c_str(), -1, SQLITE_TRANSIENT);
    if (product.categoryId > 0) sqlite3_bind_int(statement, 2, product.categoryId);
    else sqlite3_bind_null(statement, 2);
    sqlite3_bind_text(statement, 3, product.description.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_double(statement, 4, product.purchasePrice);
    sqlite3_bind_double(statement, 5, product.sellingPrice);
    sqlite3_bind_int(statement, 6, product.stockQuantity);
    sqlite3_bind_int(statement, 7, product.lowStockThreshold);
    sqlite3_bind_int(statement, 8, product.productId);
    if (!finishWrite(db, statement, error)) return false;
    if (sqlite3_changes(db) == 0) {
        error = "Product not found.";
        return false;
    }
    return true;
}

bool InventoryService::deleteProduct(int productId, std::string& error) {
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "DELETE FROM products WHERE product_id = ?;", statement, error)) return false;
    sqlite3_bind_int(statement, 1, productId);
    if (!finishWrite(db, statement, error)) {
        error = "Could not delete product. It may have purchase history. " + error;
        return false;
    }
    if (sqlite3_changes(db) == 0) {
        error = "Product not found.";
        return false;
    }
    return true;
}

bool InventoryService::addCategory(const std::string& name, std::string& error) {
    if (!validName(name, "Category", error)) return false;
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "INSERT INTO categories (category_name) VALUES (?);", statement, error)) return false;
    sqlite3_bind_text(statement, 1, name.c_str(), -1, SQLITE_TRANSIENT);
    return finishWrite(db, statement, error);
}

bool InventoryService::listCategories(std::vector<Category>& categories, std::string& error) {
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "SELECT category_id, category_name FROM categories ORDER BY category_name;",
                 statement, error)) return false;
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Category category;
        category.categoryId = sqlite3_column_int(statement, 0);
        category.categoryName = columnText(statement, 1);
        categories.push_back(category);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool InventoryService::updateCategory(int categoryId, const std::string& name,
                                      std::string& error) {
    if (!validName(name, "Category", error)) return false;
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "UPDATE categories SET category_name = ? WHERE category_id = ?;",
                 statement, error)) return false;
    sqlite3_bind_text(statement, 1, name.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(statement, 2, categoryId);
    if (!finishWrite(db, statement, error)) return false;
    if (sqlite3_changes(db) == 0) {
        error = "Category not found or the name is unchanged.";
        return false;
    }
    return true;
}

bool InventoryService::deleteCategory(int categoryId, std::string& error) {
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "DELETE FROM categories WHERE category_id = ?;", statement, error)) return false;
    sqlite3_bind_int(statement, 1, categoryId);
    if (!finishWrite(db, statement, error)) {
        error = "Could not delete category. Remove its product assignments first. " + error;
        return false;
    }
    if (sqlite3_changes(db) == 0) {
        error = "Category not found.";
        return false;
    }
    return true;
}

bool InventoryService::addSupplier(const Supplier& supplier, std::string& error) {
    if (!validName(supplier.supplierName, "Supplier", error)) return false;
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "INSERT INTO suppliers (supplier_name, phone, email, address) VALUES (?, ?, ?, ?);",
                 statement, error)) return false;
    sqlite3_bind_text(statement, 1, supplier.supplierName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 2, supplier.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 3, supplier.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 4, supplier.address.c_str(), -1, SQLITE_TRANSIENT);
    return finishWrite(db, statement, error);
}

bool InventoryService::listSuppliers(std::vector<Supplier>& suppliers, std::string& error) {
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "SELECT supplier_id, supplier_name, phone, email, address "
                     "FROM suppliers ORDER BY supplier_name;", statement, error)) return false;
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Supplier supplier;
        supplier.supplierId = sqlite3_column_int(statement, 0);
        supplier.supplierName = columnText(statement, 1);
        supplier.phone = columnText(statement, 2);
        supplier.email = columnText(statement, 3);
        supplier.address = columnText(statement, 4);
        suppliers.push_back(supplier);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool InventoryService::searchSuppliers(const std::string& term,
                                       std::vector<Supplier>& suppliers, std::string& error) {
    sqlite3_stmt* statement = NULL;
    if (!prepare(db,
        "SELECT supplier_id, supplier_name, phone, email, address FROM suppliers "
        "WHERE CAST(supplier_id AS TEXT) = ? OR supplier_name LIKE ? COLLATE NOCASE "
        "OR phone LIKE ? OR email LIKE ? COLLATE NOCASE ORDER BY supplier_name;",
        statement, error)) return false;
    const std::string pattern = "%" + term + "%";
    sqlite3_bind_text(statement, 1, term.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 2, pattern.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 3, pattern.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 4, pattern.c_str(), -1, SQLITE_TRANSIENT);
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Supplier supplier;
        supplier.supplierId = sqlite3_column_int(statement, 0);
        supplier.supplierName = columnText(statement, 1);
        supplier.phone = columnText(statement, 2);
        supplier.email = columnText(statement, 3);
        supplier.address = columnText(statement, 4);
        suppliers.push_back(supplier);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool InventoryService::updateSupplier(const Supplier& supplier, std::string& error) {
    if (!validName(supplier.supplierName, "Supplier", error)) return false;
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "UPDATE suppliers SET supplier_name = ?, phone = ?, email = ?, address = ? "
                     "WHERE supplier_id = ?;", statement, error)) return false;
    sqlite3_bind_text(statement, 1, supplier.supplierName.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 2, supplier.phone.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 3, supplier.email.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_text(statement, 4, supplier.address.c_str(), -1, SQLITE_TRANSIENT);
    sqlite3_bind_int(statement, 5, supplier.supplierId);
    if (!finishWrite(db, statement, error)) return false;
    if (sqlite3_changes(db) == 0) {
        error = "Supplier not found or the details are unchanged.";
        return false;
    }
    return true;
}

bool InventoryService::deleteSupplier(int supplierId, std::string& error) {
    sqlite3_stmt* statement = NULL;
    if (!prepare(db, "DELETE FROM suppliers WHERE supplier_id = ?;", statement, error)) return false;
    sqlite3_bind_int(statement, 1, supplierId);
    if (!finishWrite(db, statement, error)) {
        error = "Could not delete supplier. It may have purchase history. " + error;
        return false;
    }
    if (sqlite3_changes(db) == 0) {
        error = "Supplier not found.";
        return false;
    }
    return true;
}

bool InventoryService::recordPurchase(int productId, int supplierId, int quantity,
                                      double purchasePrice, std::string& error) {
    if (productId <= 0 || supplierId <= 0 || quantity <= 0 ||
        purchasePrice < 0 || !std::isfinite(purchasePrice)) {
        error = "Purchase requires valid IDs, a positive quantity, and a non-negative price.";
        return false;
    }
    const double total = quantity * purchasePrice;
    if (!std::isfinite(total)) {
        error = "Purchase total is too large.";
        return false;
    }

    char* message = NULL;
    if (sqlite3_exec(db, "BEGIN TRANSACTION;", NULL, NULL, &message) != SQLITE_OK) {
        error = message == NULL ? sqlite3_errmsg(db) : message;
        sqlite3_free(message);
        return false;
    }

    sqlite3_stmt* statement = NULL;
    if (!prepare(db,
        "INSERT INTO purchases (product_id, supplier_id, quantity, purchase_price, total_amount) "
        "VALUES (?, ?, ?, ?, ?);", statement, error)) {
        sqlite3_exec(db, "ROLLBACK;", NULL, NULL, NULL);
        return false;
    }
    sqlite3_bind_int(statement, 1, productId);
    sqlite3_bind_int(statement, 2, supplierId);
    sqlite3_bind_int(statement, 3, quantity);
    sqlite3_bind_double(statement, 4, purchasePrice);
    sqlite3_bind_double(statement, 5, total);
    const int insertResult = sqlite3_step(statement);
    sqlite3_finalize(statement);
    if (insertResult != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        sqlite3_exec(db, "ROLLBACK;", NULL, NULL, NULL);
        return false;
    }

    if (!prepare(db,
        "UPDATE products SET stock_quantity = stock_quantity + ?, purchase_price = ?, "
        "updated_at = CURRENT_TIMESTAMP WHERE product_id = ? AND stock_quantity <= ?;",
        statement, error)) {
        sqlite3_exec(db, "ROLLBACK;", NULL, NULL, NULL);
        return false;
    }
    sqlite3_bind_int(statement, 1, quantity);
    sqlite3_bind_double(statement, 2, purchasePrice);
    sqlite3_bind_int(statement, 3, productId);
    sqlite3_bind_int(statement, 4, std::numeric_limits<int>::max() - quantity);
    const int updateResult = sqlite3_step(statement);
    sqlite3_finalize(statement);
    if (updateResult != SQLITE_DONE || sqlite3_changes(db) != 1) {
        error = updateResult != SQLITE_DONE ? sqlite3_errmsg(db)
            : "Product not found or resulting stock exceeds the supported quantity.";
        sqlite3_exec(db, "ROLLBACK;", NULL, NULL, NULL);
        return false;
    }

    message = NULL;
    if (sqlite3_exec(db, "COMMIT;", NULL, NULL, &message) != SQLITE_OK) {
        error = message == NULL ? sqlite3_errmsg(db) : message;
        sqlite3_free(message);
        sqlite3_exec(db, "ROLLBACK;", NULL, NULL, NULL);
        return false;
    }
    return true;
}

bool InventoryService::listPurchases(std::vector<Purchase>& purchases, std::string& error) {
    sqlite3_stmt* statement = NULL;
    const char* sql =
        "SELECT pu.purchase_id, p.product_name, s.supplier_name, pu.quantity, "
        "pu.purchase_price, pu.total_amount, pu.purchase_date "
        "FROM purchases pu JOIN products p ON p.product_id = pu.product_id "
        "JOIN suppliers s ON s.supplier_id = pu.supplier_id ORDER BY pu.purchase_id DESC;";
    if (!prepare(db, sql, statement, error)) return false;
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Purchase purchase;
        purchase.purchaseId = sqlite3_column_int(statement, 0);
        purchase.productName = columnText(statement, 1);
        purchase.supplierName = columnText(statement, 2);
        purchase.quantity = sqlite3_column_int(statement, 3);
        purchase.purchasePrice = sqlite3_column_double(statement, 4);
        purchase.totalAmount = sqlite3_column_double(statement, 5);
        purchase.purchaseDate = columnText(statement, 6);
        purchases.push_back(purchase);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}

bool InventoryService::getInventorySummary(InventorySummary& summary, std::string& error) {
    sqlite3_stmt* statement = NULL;
    const char* sql =
        "SELECT COUNT(*), COALESCE(SUM(stock_quantity), 0), "
        "COALESCE(SUM(CASE WHEN stock_quantity > 0 AND stock_quantity <= low_stock_threshold "
        "THEN 1 ELSE 0 END), 0), "
        "COALESCE(SUM(CASE WHEN stock_quantity = 0 THEN 1 ELSE 0 END), 0), "
        "COALESCE(SUM(purchase_price * stock_quantity), 0) FROM products;";
    if (!prepare(db, sql, statement, error)) return false;
    if (sqlite3_step(statement) != SQLITE_ROW) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }
    summary.totalProducts = sqlite3_column_int(statement, 0);
    summary.totalUnits = sqlite3_column_int(statement, 1);
    summary.lowStockProducts = sqlite3_column_int(statement, 2);
    summary.outOfStockProducts = sqlite3_column_int(statement, 3);
    summary.inventoryPurchaseValue = sqlite3_column_double(statement, 4);
    sqlite3_finalize(statement);
    return true;
}

bool InventoryService::listStock(std::vector<Product>& products, std::string& error, int filter) {
    sqlite3_stmt* statement = NULL;
    const std::string sql = std::string(productSelect) +
        "WHERE (? = 0 OR (? = 1 AND p.stock_quantity > 0 "
        "AND p.stock_quantity <= p.low_stock_threshold) "
        "OR (? = 2 AND p.stock_quantity = 0)) "
        "ORDER BY CASE WHEN p.stock_quantity = 0 THEN 0 "
        "WHEN p.stock_quantity <= p.low_stock_threshold THEN 1 ELSE 2 END, p.product_name;";
    if (!prepare(db, sql, statement, error)) return false;
    sqlite3_bind_int(statement, 1, filter);
    sqlite3_bind_int(statement, 2, filter);
    sqlite3_bind_int(statement, 3, filter);
    int result;
    while ((result = sqlite3_step(statement)) == SQLITE_ROW) {
        Product product;
        readProduct(statement, product);
        products.push_back(product);
    }
    sqlite3_finalize(statement);
    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        return false;
    }
    return true;
}
