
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

    int choice;

    std::cout << "\n===== AUTHENTICATION TEST =====\n";
    std::cout << "1. Register\n";
    std::cout << "2. Login\n";
    std::cout << "Enter choice: ";
    std::cin >> choice;

    std::string username;
    std::string password;

    std::cout << "Enter username: ";
    std::cin >> username;

    std::cout << "Enter password: ";
    std::cin >> password;

    if (choice == 1) {

        if (auth.registerUser(username, password, error)) {
            std::cout << "\nRegistration successful!\n";
        }
        else {
            std::cout << "\nRegistration failed: "
                      << error << "\n";
        }

    }
    else if (choice == 2) {

        User loggedInUser;

        if (auth.login(username, password, loggedInUser, error)) {

            std::cout << "\nLogin successful!\n";
            std::cout << "Welcome, "
                      << loggedInUser.username << "!\n";

            std::cout << "User ID: "
                      << loggedInUser.userId << "\n";

            std::cout << "Role: "
                      << loggedInUser.role << "\n";
        }
        else {
            std::cout << "\nLogin failed: "
                      << error << "\n";
        }

    }
    else {
        std::cout << "Invalid choice.\n";
    }

    return 0;
}
