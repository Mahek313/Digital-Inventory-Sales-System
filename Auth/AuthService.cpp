
#include "AuthService.h"

#include <openssl/evp.h>
#include <openssl/rand.h>
#include <openssl/crypto.h>

#include <sstream>
#include <iomanip>
#include <vector>
#include <string>

// Convert binary data into hexadecimal text
static std::string toHex(
    const unsigned char* data,
    size_t length
) {
    std::ostringstream result;

    for (size_t i = 0; i < length; i++) {
        result << std::hex << std::setw(2)
               << std::setfill('0') << (int)data[i];
    }

    return result.str();
}

// Generate a secure password hash
static bool generatePasswordHash(
    const std::string& password,
    std::string& passwordHash
) {
    const int iterations = 600000;

    std::vector<unsigned char> salt(16);
    std::vector<unsigned char> hash(32);

    if (RAND_bytes(salt.data(), salt.size()) != 1) {
        return false;
    }

    if (PKCS5_PBKDF2_HMAC(
        password.c_str(),
        static_cast<int>(password.size()),
        salt.data(),
        static_cast<int>(salt.size()),
        iterations,
        EVP_sha256(),
        static_cast<int>(hash.size()),
        hash.data()
    ) != 1) {
        return false;
    }

    passwordHash =
        "pbkdf2_sha256$" +
        std::to_string(iterations) + "$" +
        toHex(salt.data(), salt.size()) + "$" +
        toHex(hash.data(), hash.size());

    return true;
}

// Verify password against stored hash
static bool verifyPassword(
    const std::string& password,
    const std::string& storedHash
) {
    std::istringstream input(storedHash);

    std::string algorithm;
    std::string iterationsText;
    std::string saltHex;
    std::string hashHex;
    std::string extra;

    if (!std::getline(input, algorithm, '$') ||
        !std::getline(input, iterationsText, '$') ||
        !std::getline(input, saltHex, '$') ||
        !std::getline(input, hashHex, '$') ||
        std::getline(input, extra, '$')) {
        return false;
    }

    if (algorithm != "pbkdf2_sha256" ||
        iterationsText != "600000" ||
        saltHex.size() != 32 ||
        hashHex.size() != 64) {
        return false;
    }

    std::vector<unsigned char> salt(16);
    std::vector<unsigned char> expectedHash(32);
    std::vector<unsigned char> actualHash(32);

    auto fromHex = [](const std::string& hex,
                      std::vector<unsigned char>& bytes) {
        for (size_t i = 0; i < bytes.size(); i++) {
            try {
                bytes[i] = static_cast<unsigned char>(
                    std::stoul(hex.substr(i * 2, 2), nullptr, 16)
                );
            }
            catch (...) {
                return false;
            }
        }
        return true;
    };

    if (!fromHex(saltHex, salt) ||
        !fromHex(hashHex, expectedHash)) {
        return false;
    }

    if (PKCS5_PBKDF2_HMAC(
        password.c_str(),
        static_cast<int>(password.size()),
        salt.data(),
        static_cast<int>(salt.size()),
        600000,
        EVP_sha256(),
        static_cast<int>(actualHash.size()),
        actualHash.data()
    ) != 1) {
        return false;
    }

    return CRYPTO_memcmp(
        actualHash.data(),
        expectedHash.data(),
        actualHash.size()
    ) == 0;
}

// Constructor
AuthService::AuthService() {
    db = nullptr;
}

// Destructor
AuthService::~AuthService() {
    if (db != nullptr) {
        sqlite3_close(db);
    }
}

// Connect to database and create users table
bool AuthService::open(std::string& error) {

    int result = sqlite3_open("inventory.db", &db);

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_close(db);
        db = nullptr;
        return false;
    }

    const char* sql = R"(
        CREATE TABLE IF NOT EXISTS users (
            user_id INTEGER PRIMARY KEY AUTOINCREMENT,
            username TEXT NOT NULL COLLATE NOCASE UNIQUE,
            password_hash TEXT NOT NULL,
            role TEXT NOT NULL CHECK(role IN ('admin', 'staff'))
        );
    )";

    char* errorMessage = nullptr;

    result = sqlite3_exec(
        db, sql, nullptr, nullptr, &errorMessage
    );

    if (result != SQLITE_OK) {
        error = errorMessage ? errorMessage : sqlite3_errmsg(db);
        sqlite3_free(errorMessage);
        return false;
    }

    return true;
}

// Register a new staff user
bool AuthService::registerUser(
    const std::string& username,
    const std::string& password,
    std::string& error
) {

    if (username.empty() || password.empty()) {
        error = "Username and password cannot be empty.";
        return false;
    }

    if (username.length() < 3 || username.length() > 30) {
        error = "Username must be between 3 and 30 characters.";
        return false;
    }

    if (password.length() < 8) {
        error = "Password must contain at least 8 characters.";
        return false;
    }

    if (db == nullptr) {
        error = "Database is not connected.";
        return false;
    }

    std::string passwordHash;

    if (!generatePasswordHash(password, passwordHash)) {
        error = "Password hashing failed.";
        return false;
    }

    const char* sql =
        "INSERT INTO users (username, password_hash, role) "
        "VALUES (?, ?, 'staff');";

    sqlite3_stmt* statement = nullptr;

    int result = sqlite3_prepare_v2(
        db, sql, -1, &statement, nullptr
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        return false;
    }

    result = sqlite3_bind_text(
        statement, 1, username.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    result = sqlite3_bind_text(
        statement, 2, passwordHash.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    result = sqlite3_step(statement);

    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    sqlite3_finalize(statement);

    return true;
}

// Login an existing user
bool AuthService::login(
    const std::string& username,
    const std::string& password,
    User& loggedInUser,
    std::string& error
) {

    if (username.empty() || password.empty()) {
        error = "Username and password cannot be empty.";
        return false;
    }

    if (db == nullptr) {
        error = "Database is not connected.";
        return false;
    }

    const char* sql =
        "SELECT user_id, username, password_hash, role "
        "FROM users WHERE username = ?;";

    sqlite3_stmt* statement = nullptr;

    int result = sqlite3_prepare_v2(
        db, sql, -1, &statement, nullptr
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        return false;
    }

    result = sqlite3_bind_text(
        statement, 1, username.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    result = sqlite3_step(statement);

    if (result != SQLITE_ROW) {
        error = "Invalid username or password.";
        sqlite3_finalize(statement);
        return false;
    }

    int userId = sqlite3_column_int(statement, 0);

    const unsigned char* dbUsername =
        sqlite3_column_text(statement, 1);

    const unsigned char* dbPasswordHash =
        sqlite3_column_text(statement, 2);

    const unsigned char* dbRole =
        sqlite3_column_text(statement, 3);

    if (dbUsername == nullptr ||
        dbPasswordHash == nullptr ||
        dbRole == nullptr) {
        error = "Invalid username or password.";
        sqlite3_finalize(statement);
        return false;
    }

    std::string storedUsername(
        reinterpret_cast<const char*>(dbUsername)
    );

    std::string storedHash(
        reinterpret_cast<const char*>(dbPasswordHash)
    );

    std::string storedRole(
        reinterpret_cast<const char*>(dbRole)
    );

    if (!verifyPassword(password, storedHash)) {
        error = "Invalid username or password.";
        sqlite3_finalize(statement);
        return false;
    }

    loggedInUser.userId = userId;
    loggedInUser.username = storedUsername;
    loggedInUser.role = storedRole;

    sqlite3_finalize(statement);

    return true;
}

// Check whether user is Admin
bool AuthService::isAdmin(const User& user) const {
    return user.role == "admin";
}

// Check whether user is Staff
bool AuthService::isStaff(const User& user) const {
    return user.role == "staff";
}

// Create the first Admin account only
bool AuthService::createInitialAdmin(
    const std::string& username,
    const std::string& password,
    std::string& error
) {

    if (username.empty() || password.empty()) {
        error = "Username and password cannot be empty.";
        return false;
    }

    if (username.length() < 3 || username.length() > 30) {
        error = "Username must be between 3 and 30 characters.";
        return false;
    }

    if (password.length() < 8) {
        error = "Password must contain at least 8 characters.";
        return false;
    }

    if (db == nullptr) {
        error = "Database is not connected.";
        return false;
    }

    char* errorMessage = nullptr;

    int result = sqlite3_exec(
        db, "BEGIN IMMEDIATE;", nullptr, nullptr, &errorMessage
    );

    if (result != SQLITE_OK) {
        error = errorMessage ? errorMessage : sqlite3_errmsg(db);
        sqlite3_free(errorMessage);
        return false;
    }

    const char* checkSql =
        "SELECT COUNT(*) FROM users WHERE role = 'admin';";

    sqlite3_stmt* checkStatement = nullptr;

    result = sqlite3_prepare_v2(
        db, checkSql, -1, &checkStatement, nullptr
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    result = sqlite3_step(checkStatement);

    if (result != SQLITE_ROW) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(checkStatement);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    int adminCount = sqlite3_column_int(checkStatement, 0);

    sqlite3_finalize(checkStatement);

    if (adminCount > 0) {
        error = "An Admin account already exists.";
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    std::string passwordHash;

    if (!generatePasswordHash(password, passwordHash)) {
        error = "Password hashing failed.";
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    const char* insertSql =
        "INSERT INTO users (username, password_hash, role) "
        "VALUES (?, ?, 'admin');";

    sqlite3_stmt* insertStatement = nullptr;

    result = sqlite3_prepare_v2(
        db, insertSql, -1, &insertStatement, nullptr
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    result = sqlite3_bind_text(
        insertStatement, 1, username.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(insertStatement);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    result = sqlite3_bind_text(
        insertStatement, 2, passwordHash.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(insertStatement);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    result = sqlite3_step(insertStatement);

    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(insertStatement);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    sqlite3_finalize(insertStatement);

    result = sqlite3_exec(
        db, "COMMIT;", nullptr, nullptr, &errorMessage
    );

    if (result != SQLITE_OK) {
        error = errorMessage ? errorMessage : sqlite3_errmsg(db);
        sqlite3_free(errorMessage);
        sqlite3_exec(db, "ROLLBACK;", nullptr, nullptr, nullptr);
        return false;
    }

    return true;
}
