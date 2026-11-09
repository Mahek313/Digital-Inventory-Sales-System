#include <iostream>
#include "AuthService.h"

int main() {
    AuthService auth;
    std::string error;

    if (!auth.open(error)) {
        std::cout << "Database error: " << error << "\n";
        return 1;
    }

    std::string username;
    std::string password;

    std::cout << "Enter Admin username: ";
    std::cin >> username;

    std::cout << "Enter Admin password: ";
    std::cin >> password;

    if (auth.createInitialAdmin(username, password, error)) {
        std::cout << "Initial Admin created successfully!\n";
    } else {
        std::cout << "Admin creation failed: " << error << "\n";
    }

    return 0;
}