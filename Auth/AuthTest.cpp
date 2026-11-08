#include <iostream>
#include "AuthService.h"

int main() {
    AuthService auth;

    std::string error;

    if (auth.open(error)) {
        std::cout << "Database connected successfully!\n";
        std::cout << "Users table is ready!\n";
    }
    else {
        std::cout << "Database connection failed: " << error << "\n";
    }

    return 0;
}