
#include <iostream>
#include "AuthService.h"

int main() {

    AuthService auth;
    std::string error;

    // Connect to database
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

    // Registration
    if (choice == 1) {

        if (auth.registerUser(username, password, error)) {
            std::cout << "\nRegistration successful!\n";
            std::cout << "Assigned role: staff\n";
        }
        else {
            std::cout << "\nRegistration failed: "
                      << error << "\n";
        }
    }

    // Login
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

            // Role verification
            std::cout << "Is Admin: "
                      << (auth.isAdmin(loggedInUser) ? "Yes" : "No")
                      << "\n";

            std::cout << "Is Staff: "
                      << (auth.isStaff(loggedInUser) ? "Yes" : "No")
                      << "\n";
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
