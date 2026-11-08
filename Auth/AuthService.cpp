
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

    // Generate random salt
    if (RAND_bytes(salt.data(), salt.size()) != 1) {
        return false;
    }

    // Derive password hash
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

    // Store algorithm, iterations, salt and hash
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

    if (!std::getline(input, algorithm, '$') ||
        !std::getline(input, iterationsText, '$') ||
        !std::getline(input, saltHex, '$') ||
        !std::getline(input, hashHex, '$')) {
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

    // Convert hexadecimal text into bytes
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

    // Generate hash from entered password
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

    // Compare hashes in constant time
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

    // 1. Validate input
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

    // 2. Check database connection
    if (db == nullptr) {
        error = "Database is not connected.";
        return false;
    }

    // 3. Generate secure password hash
    std::string passwordHash;

    if (!generatePasswordHash(password, passwordHash)) {
        error = "Password hashing failed.";
        return false;
    }

    // 4. Prepare SQL query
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

    // 5. Bind username
    result = sqlite3_bind_text(
        statement, 1, username.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    // 6. Bind password hash
    result = sqlite3_bind_text(
        statement, 2, passwordHash.c_str(), -1, SQLITE_TRANSIENT
    );

    if (result != SQLITE_OK) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    // 7. Execute INSERT query
    result = sqlite3_step(statement);

    if (result != SQLITE_DONE) {
        error = sqlite3_errmsg(db);
        sqlite3_finalize(statement);
        return false;
    }

    // 8. Release prepared statement
    sqlite3_finalize(statement);

    return true;
}
