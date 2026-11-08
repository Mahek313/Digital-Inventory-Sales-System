
#ifndef AUTH_SERVICE_H
#define AUTH_SERVICE_H

#include <string>
#include "User.h"
#include "../sqlite3.h"

class AuthService {
private:
    sqlite3* db;

public:
    AuthService();
    ~AuthService();

    AuthService(const AuthService&) = delete;
    AuthService& operator=(const AuthService&) = delete;

    bool open(std::string& error);

    bool registerUser(
        const std::string& username,
        const std::string& password,
        std::string& error
    );
bool createInitialAdmin(
    const std::string& username,
    const std::string& password,
    std::string& error
);
    bool login(
        const std::string& username,
        const std::string& password,
        User& loggedInUser,
        std::string& error
    );

    // Role verification
    bool isAdmin(const User& user) const;
    bool isStaff(const User& user) const;
};

#endif
