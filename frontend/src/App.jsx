import { useState } from 'react'
import {
  LayoutDashboard, Package, ShoppingCart, ShoppingBag,
  Tags, Truck, BarChart3, Settings, Search, Bell,
  Moon, Sun, TrendingUp, TrendingDown, AlertTriangle,
  ArrowUpRight, Plus, Menu, X, Boxes, IndianRupee
} from 'lucide-react'
import './App.css'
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

const products = [
  { id: 'PRD001', name: 'Wireless Headphones', category: 'Electronics', stock: 42, price: 2499, status: 'In Stock' },
  { id: 'PRD002', name: 'Mechanical Keyboard', category: 'Electronics', stock: 8, price: 3299, status: 'Low Stock' },
  { id: 'PRD003', name: 'Office Chair', category: 'Furniture', stock: 24, price: 5999, status: 'In Stock' },
  { id: 'PRD004', name: 'USB-C Hub', category: 'Accessories', stock: 3, price: 1499, status: 'Critical' },
  { id: 'PRD005', name: 'Laptop Stand', category: 'Accessories', stock: 35, price: 899, status: 'In Stock' },
]

const transactions = [
  { id: '#SAL-1024', customer: 'Rahul Sharma', date: '06 Dec 2026', amount: 7499, status: 'Completed', type: 'Sale' },
  { id: '#PUR-1023', customer: 'Tech Supplies Co.', date: '05 Dec 2026', amount: 12500, status: 'Pending', type: 'Purchase' },
  { id: '#SAL-1022', customer: 'Priya Nair', date: '05 Dec 2026', amount: 3299, status: 'Completed', type: 'Sale' },
  { id: '#SAL-1021', customer: 'Arjun Kumar', date: '04 Dec 2026', amount: 5999, status: 'Completed', type: 'Sale' },
]

const stats = [
  { label: 'Total Products', value: '248', change: '+12.5%', positive: true, icon: Package, color: 'purple' },
  { label: 'Total Sales', value: '₹84,250', change: '+8.2%', positive: true, icon: IndianRupee, color: 'green' },
  { label: 'Total Purchases', value: '₹42,800', change: '+4.3%', positive: true, icon: ShoppingBag, color: 'blue' },
  { label: 'Low Stock Items', value: '12', change: '-2.4%', positive: false, icon: AlertTriangle, color: 'orange' },
]

function App() {
  const [darkMode, setDarkMode] = useState(false)
  const [activePage, setActivePage] = useState('Dashboard')
  const [search, setSearch] = useState('')
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const filteredProducts = products.filter(product =>
    product.name.toLowerCase().includes(search.toLowerCase()) ||
    product.id.toLowerCase().includes(search.toLowerCase())
  )

  return (
    <div className={`app-shell ${darkMode ? 'dark' : 'light'}`}>
      <aside className={`sidebar ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <div className="brand">
          <div className="brand-icon"><Boxes size={25} /></div>
          <div>
            <h2>StockWise</h2>
            <span>Inventory Manager</span>
          </div>
          <button className="mobile-close" onClick={() => setSidebarOpen(false)}><X /></button>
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
              {name === 'Inventory' && <span className="nav-count">12</span>}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="help-card">
            <div className="help-icon"><Settings size={19} /></div>
            <h4>Need help?</h4>
            <p>Manage your inventory with ease.</p>
            <button onClick={() => setActivePage('Settings')}>Settings <ArrowUpRight size={14} /></button>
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

      {sidebarOpen && <div className="sidebar-overlay" onClick={() => setSidebarOpen(false)} />}

      <main className="main-content">
        <header className="topbar">
          <div className="topbar-left">
            <button className="mobile-menu" onClick={() => setSidebarOpen(true)}><Menu /></button>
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
            <button className="icon-button" onClick={() => setDarkMode(!darkMode)} title="Toggle theme">
              {darkMode ? <Sun size={20} /> : <Moon size={20} />}
            </button>
            <button className="icon-button notification-button" title="Notifications">
              <Bell size={20} /><span />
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
                <button className="primary-button" onClick={() => setActivePage('Inventory')}>
                  <Plus size={18} /> Manage Inventory
                </button>
              </section>

              <section className="stats-grid">
                {stats.map(({ label, value, change, positive, icon: Icon, color }) => (
                  <div className="stat-card" key={label}>
                    <div className="stat-top">
                      <div className={`stat-icon ${color}`}><Icon size={21} /></div>
                      <span className={`stat-change ${positive ? 'positive' : 'negative'}`}>
                        {positive ? <TrendingUp size={14} /> : <TrendingDown size={14} />}
                        {change}
                      </span>
                    </div>
                    <p>{label}</p>
                    <h2>{value}</h2>
                    <span className="stat-caption">Compared to last month</span>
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
                    <button className="text-button" onClick={() => setActivePage('Inventory')}>View all <ArrowUpRight size={15} /></button>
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
                                <div className="product-icon"><Package size={18} /></div>
                                <div><strong>{product.name}</strong><span>{product.id}</span></div>
                              </div>
                            </td>
                            <td>{product.category}</td>
                            <td><strong>{product.stock}</strong></td>
                            <td>₹{product.price.toLocaleString('en-IN')}</td>
                            <td><span className={`status ${product.status.toLowerCase().replace(' ', '-')}`}>{product.status}</span></td>
                          </tr>
                        ))}
                        {filteredProducts.length === 0 && (
                          <tr><td colSpan="5" className="empty-state">No matching products found.</td></tr>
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
                    <span className="alert-count">2 Alerts</span>
                  </div>
                  <div className="alert-list">
                    <div className="alert-item">
                      <div className="alert-product-icon"><AlertTriangle size={19} /></div>
                      <div className="alert-details"><strong>USB-C Hub</strong><span>Only 3 units left</span></div>
                      <span className="critical-tag">Critical</span>
                    </div>
                    <div className="alert-item">
                      <div className="alert-product-icon warning"><AlertTriangle size={19} /></div>
                      <div className="alert-details"><strong>Mechanical Keyboard</strong><span>Only 8 units left</span></div>
                      <span className="warning-tag">Low</span>
                    </div>
                  </div>
                  <button className="restock-button" onClick={() => setActivePage('Purchases')}>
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
                  <button className="text-button" onClick={() => setActivePage('Sales')}>View all <ArrowUpRight size={15} /></button>
                </div>
                <div className="table-wrapper">
                  <table>
                    <thead>
                      <tr><th>TRANSACTION ID</th><th>NAME</th><th>DATE</th><th>AMOUNT</th><th>TYPE</th><th>STATUS</th></tr>
                    </thead>
                    <tbody>
                      {transactions.map(item => (
                        <tr key={item.id}>
                          <td><strong>{item.id}</strong></td>
                          <td>{item.customer}</td>
                          <td>{item.date}</td>
                          <td><strong>₹{item.amount.toLocaleString('en-IN')}</strong></td>
                          <td>{item.type}</td>
                          <td><span className={`status ${item.status.toLowerCase()}`}>{item.status}</span></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
              <footer className="footer">© 2026 StockWise Inventory Management. All rights reserved.</footer>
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
              <button className="primary-button" onClick={() => setActivePage('Dashboard')}>Back to Dashboard</button>
            </section>
          )}
        </div>
      </main>
    </div>
  )
}

export default App
