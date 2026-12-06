
import { useState, useEffect } from 'react'
import {
  LayoutDashboard, Package, ShoppingCart, ShoppingBag,
  Tags, Truck, BarChart3, Settings, Search, Bell,
  Moon, Sun, TrendingUp, AlertTriangle,
  ArrowUpRight, Plus, Menu, X, Boxes, IndianRupee
} from 'lucide-react'
import './App.css'
import { apiRequest } from './api'
import Inventory from './pages/Inventory'
import Sales from './pages/Sales'
import Purchases from './pages/Purchases'
import Categories from './pages/Categories'
import Suppliers from './pages/Suppliers'
import Reports from './pages/Reports'

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Inventory', icon: Package },
  { name: 'Sales', icon: ShoppingCart },
  { name: 'Purchases', icon: ShoppingBag },
  { name: 'Categories', icon: Tags },
  { name: 'Suppliers', icon: Truck },
  { name: 'Reports', icon: BarChart3 },
]

function App() {
  const [darkMode, setDarkMode] = useState(false)
  const [activePage, setActivePage] = useState('Dashboard')
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const [dashboard, setDashboard] = useState(null)
  const [products, setProducts] = useState([])
  const [categories, setCategories] = useState([])
  const [sales, setSales] = useState([])
  const [purchases, setPurchases] = useState([])
  const [suppliers, setSuppliers] = useState([])

  useEffect(() => {
    loadDashboard()
  }, [])

  const loadDashboard = async () => {
    try {
      const [
        dashboardData,
        productData,
        categoryData,
        salesData,
        purchaseData,
        supplierData
      ] = await Promise.all([
        apiRequest('/dashboard'),
        apiRequest('/products'),
        apiRequest('/categories'),
        apiRequest('/sales'),
        apiRequest('/purchases'),
        apiRequest('/suppliers')
      ])

      setDashboard(dashboardData)
      setCategories(categoryData)
      setSuppliers(supplierData)

      setProducts(productData.map(p => {
        const category = categoryData.find(
          c => c.category_id === p.category_id
        )

        const stock = Number(p.stock_quantity)
        const threshold = Number(p.threshold || 5)

        return {
          id: p.product_id,
          name: p.product_name,
          category: category?.category_name || 'Unassigned',
          stock,
          price: Number(p.selling_price),
          status: stock <= threshold
            ? stock === 0 ? 'Out of Stock' : 'Low Stock'
            : 'In Stock'
        }
      }))

      setSales(salesData)
      setPurchases(purchaseData)
    } catch (error) {
      console.error('Dashboard loading error:', error)
      alert(`Dashboard could not load: ${error.message}`)
    }
  }

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(search.toLowerCase()) ||
    String(product.id).toLowerCase().includes(search.toLowerCase())
  )

  const lowStockProducts = products.filter(
    product => product.status !== 'In Stock'
  )

  const totalSales = Number(dashboard?.total_sales_amount || 0)
  const totalPurchases = Number(dashboard?.total_purchase_amount || 0)
  const totalProducts = Number(dashboard?.total_products || 0)

  const stats = [
    {
      label: 'Total Products',
      value: totalProducts.toLocaleString('en-IN'),
      icon: Package,
      color: 'purple'
    },
    {
      label: 'Total Sales',
      value: `₹${totalSales.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      color: 'green'
    },
    {
      label: 'Total Purchases',
      value: `₹${totalPurchases.toLocaleString('en-IN')}`,
      icon: ShoppingBag,
      color: 'blue'
    },
    {
      label: 'Low Stock Items',
      value: lowStockProducts.length.toLocaleString('en-IN'),
      icon: AlertTriangle,
      color: 'orange'
    },
  ]

  const transactions = [
    ...sales.map(s => ({
      id: `SAL-${s.sale_id}`,
      name: s.item_name,
      amount: Number(s.total_amount),
      type: 'Sale',
      status: 'Completed',
      date: 'Date unavailable'
    })),
    ...purchases.map(p => {
      const product = products.find(
        item => item.id === p.product_id
      )
      const supplier = suppliers.find(
        item => item.supplier_id === p.supplier_id
      )

      return {
        id: `PUR-${p.purchase_id}`,
        name: supplier?.supplier_name || product?.name || 'Purchase',
        amount: Number(p.total_cost),
        type: 'Purchase',
        status: 'Completed',
        date: p.timestamp || 'Date unavailable'
      }
    })
  ].slice(0, 6)

  return (
    <div className={`app-shell ${darkMode ? 'dark' : 'light'}`}>
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon"><Boxes size={25} /></div>
          <div>
            <h2>StockWise</h2>
            <span>Inventory Manager</span>
          </div>
          <button className="mobile-close" onClick={() => setSidebarOpen(false)}>
            <X />
          </button>
        </div>

        <div className="nav-label">MAIN MENU</div>
        <nav className="navigation">
          {navigation.map(({ name, icon: Icon }) => (
            <button
              key={name}
              className={`nav-item ${activePage === name ? 'active' : ''}`}
              onClick={() => {
                setActivePage(name)
                setSidebarOpen(false)
              }}
            >
              <Icon size={19} />
              <span>{name}</span>
              {name === 'Inventory' && (
                <span className="nav-count">{totalProducts}</span>
              )}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Settings size={19} /></div>
            <h4>Need help?</h4>
            <p>Manage your inventory with ease.</p>
            <button onClick={() => setActivePage('Settings')}>
              Settings <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="profile">
            <div className="avatar">MM</div>
            <div className="profile-info">
              <strong>Admin User</strong>
              <span>Administrator</span>
            </div>
            <Settings size={18} className="profile-settings" />
          </div>
        </div>
      </aside>

      {sidebarOpen && (
        <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />
      )}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setSidebarOpen(true)}>
              <Menu />
            </button>
            <div>
              <div className="breadcrumb">Pages / <strong>{activePage}</strong></div>
              <h3>{activePage}</h3>
            </div>
          </div>

          <div className="topbar-actions">
            <div className="search-box">
              <Search size={18} />
              <input
                type="text"
                placeholder="Search products..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
              <kbd>⌘ K</kbd>
            </div>

            <button
              className="icon-button"
              onClick={() => setDarkMode(!darkMode)}
              title="Toggle theme"
            >
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>

            <button className="icon-button notification-button" title="Notifications">
              <Bell size={20} />
              <span />
            </button>

            <div className="top-avatar">MM</div>
          </div>
        </header>

        <div className="page-content">
          {activePage === 'Dashboard' ? (
            <>
              <section className="welcome-section">
                <div>
                  <h1>Welcome back, Admin! <span>👋</span></h1>
                  <p>Here's what's happening with your store today.</p>
                </div>
                <button
                  className="primary-button"
                  onClick={() => setActivePage('Inventory')}
                >
                  <Plus size={18} /> Manage Inventory
                </button>
              </section>

              <section className="stats-grid">
                {stats.map(({ label, value, icon: Icon, color }) => (
                  <div className="stat-card" key={label}>
                    <div className="stat-top">
                      <div className={`stat-icon ${color}`}>
                        <Icon size={21} />
                      </div>
                    </div>
                    <p>{label}</p>
                    <h2>{value}</h2>
                    <span className="stat-caption">Current database total</span>
                  </div>
                ))}
              </section>

              <section className="dashboard-grid">
                <div className="panel inventory-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Inventory Overview</h3>
                      <p>Keep track of your product stock</p>
                    </div>
                    <button
                      className="text-button"
                      onClick={() => setActivePage('Inventory')}
                    >
                      View all <ArrowUpRight size={15} />
                    </button>
                  </div>

                  <div className="table-wrapper">
                    <table>
                      <thead>
                        <tr>
                          <th>PRODUCT</th>
                          <th>CATEGORY</th>
                          <th>STOCK</th>
                          <th>PRICE</th>
                          <th>STATUS</th>
                        </tr>
                      </thead>
                      <tbody>
                        {filteredProducts.map(product => (
                          <tr key={product.id}>
                            <td>
                              <div className="product-name">
                                <div className="product-icon">
                                  <Package size={18} />
                                </div>
                                <div>
                                  <strong>{product.name}</strong>
                                  <span>PRD{product.id}</span>
                                </div>
                              </div>
                            </td>
                            <td>{product.category}</td>
                            <td><strong>{product.stock}</strong></td>
                            <td>₹{product.price.toLocaleString('en-IN')}</td>
                            <td>
                              <span className={`status ${product.status.toLowerCase().replaceAll(' ', '-')}`}>
                                {product.status}
                              </span>
                            </td>
                          </tr>
                        ))}
                        {filteredProducts.length === 0 && (
                          <tr>
                            <td colSpan="5" className="empty-state">
                              No matching products found.
                            </td>
                          </tr>
                        )}
                      </tbody>
                    </table>
                  </div>
                </div>

                <div className="panel alerts-panel">
                  <div className="panel-heading">
                    <div>
                      <h3>Low Stock Alerts</h3>
                      <p>Products that need attention</p>
                    </div>
                    <span className="alert-count">
                      {lowStockProducts.length} Alerts
                    </span>
                  </div>

                  <div className="alert-list">
                    {lowStockProducts.map(product => (
                      <div className="alert-item" key={product.id}>
                        <div className="alert-product-icon">
                          <AlertTriangle size={19} />
                        </div>
                        <div className="alert-details">
                          <strong>{product.name}</strong>
                          <span>Only {product.stock} units left</span>
                        </div>
                        <span className={product.stock === 0 ? 'critical-tag' : 'warning-tag'}>
                          {product.stock === 0 ? 'Out' : 'Low'}
                        </span>
                      </div>
                    ))}

                    {lowStockProducts.length === 0 && (
                      <p className="empty-state">No low-stock products.</p>
                    )}
                  </div>

                  <button
                    className="restock-button"
                    onClick={() => setActivePage('Purchases')}
                  >
                    <Plus size={17} /> Restock Products
                  </button>
                </div>
              </section>

              <section className="panel transactions-panel">
                <div className="panel-heading">
                  <div>
                    <h3>Recent Transactions</h3>
                    <p>Your latest sales and purchase activity</p>
                  </div>
                  <button
                    className="text-button"
                    onClick={() => setActivePage('Sales')}
                  >
                    View all <ArrowUpRight size={15} />
                  </button>
                </div>

                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr>
                        <th>TRANSACTION ID</th>
                        <th>NAME</th>
                        <th>DATE</th>
                        <th>AMOUNT</th>
                        <th>TYPE</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {transactions.map(item => (
                        <tr key={item.id}>
                          <td><strong>{item.id}</strong></td>
                          <td>{item.name}</td>
                          <td>{item.date}</td>
                          <td><strong>₹{item.amount.toLocaleString('en-IN')}</strong></td>
                          <td>{item.type}</td>
                          <td>
                            <span className={`status ${item.status.toLowerCase()}`}>
                              {item.status}
                            </span>
                          </td>
                        </tr>
                      ))}

                      {transactions.length === 0 && (
                        <tr>
                          <td colSpan="6" className="empty-state">
                            No transactions found.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </section>

              <footer className="footer">
                © 2026 StockWise Inventory Management. All rights reserved.
              </footer>
            </>
          ) : activePage === 'Inventory' ? (
            <Inventory />
          ) : activePage === 'Sales' ? (
            <Sales />
          ) : activePage === 'Purchases' ? (
            <Purchases />
          ) : activePage === 'Categories' ? (
            <Categories />
          ) : activePage === 'Suppliers' ? (
            <Suppliers />
          ) : activePage === 'Reports' ? (
            <Reports />
          ) : (
            <section className="placeholder-panel">
              <div className="placeholder-icon"><Boxes size={32} /></div>
              <h2>{activePage}</h2>
              <p>This section is ready for development. We'll connect it to your inventory APIs next.</p>
              <button
                className="primary-button"
                onClick={() => setActivePage('Dashboard')}
              >
                Back to Dashboard
              </button>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
