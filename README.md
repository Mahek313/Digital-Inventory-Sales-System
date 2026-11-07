# Digital Inventory Sales System

A collaborative, multi-module C++ inventory and sales management system powered by a self-contained SQLite database.

## 🛠️ Architecture & Database Strategy
- **Database:** SQLite3 (using amalgamation files `sqlite3.c` and `sqlite3.h`).
- **Zero External Dependencies:** No need to install heavy database software (like MySQL or PostgreSQL). Everything runs locally out of a shared SQLite file (`inventory.db`).
- **Team Synchronization:** All modules point to the same local `inventory.db` file to ensure seamless data sharing across the team.

---

## 🚀 Team Development Guide

### 1. Pull the Latest Code
Make sure you pull the latest branch updates before building:
```cmd
git pull origin sales-module


 2. Compilation Instructions (Windows / MinGW)

To compile the sales module with SQLite support, run the following commands in your terminal (ensuring sqlite3.c and sqlite3.h are in your root folder):

DOS
# Step 1: Compile the SQLite core engine (do this once)
gcc -c sqlite3.c -o sqlite3.o

# Step 2: Compile the sales module source code
g++ -c sales.cpp -o sales.o

# Step 3: Link everything together into an executable
g++ sales.o sqlite3.o -o sales

# Step 4: Run the application
sales.exe


Database Schema
Sales Table (sales)

Column Name	  Data Type 	Constraints	    Description
sale_id	      INTEGER	    PRIMARY KEY     AUTOINCREMENT	Unique identifier for each sale
item_name	   TEXT	        NOT NULL	    Name of the item sold
quantity	  INTEGER	   NOT NULL	        Quantity purchased
price_per_unit	REAL	    NOT NULL	    Price per individual unit
total_amount	REAL	   NOT NULL	          Calculated total (quantity × price)

⚠️ Important Guidelines for Contributors
Never commit binaries or databases: .db, .exe, and .o files are ignored via .gitignore to prevent repository clutter.

Local Execution: Each teammate's local executable will automatically initialize and read from inventory.db during runtime.


### Next Steps to Save & Push:
1. Press **`Ctrl + S`** in VS Code to save the file.
2. Run these commands in your terminal to update GitHub:
   ```cmd
   git add README.md
   git commit -m "Update README with clean Markdown formatting"
   git push origin sales-module

