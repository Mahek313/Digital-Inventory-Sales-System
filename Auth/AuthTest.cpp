
#include <iostream>
#include "AuthService.h"

int main() {
    AuthService auth;
    std::string error;

    if (!auth.open(error)) {
        std::cout << "Database connection failed: "
                  << error << "\n";
        return 1;
    }

    std::cout << "Database connected successfully!\n";

    std::string username;
    std::string password;

    std::cout << "\n--- User Registration ---\n";

    std::cout << "Enter username: ";
    std::cin >> username;

    std::cout << "Enter password: ";
    std::cin >> password;

    if (auth.registerUser(username, password, error)) {
        std::cout << "\nRegistration successful!\n";
    }
    else {
        std::cout << "\nRegistration failed: "
                  << error << "\n";
    }

    return 0;
}
