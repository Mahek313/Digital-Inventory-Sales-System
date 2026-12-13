
import { useState, useEffect, useCallback } from 'react'
import {
  Home as HomeIcon, LayoutDashboard, Package, ShoppingCart, ShoppingBag,
  Tags, Truck, BarChart3, Search, Bell,
  Moon, Sun, AlertTriangle, LogIn, LogOut, UserRound, Check,
  ArrowUpRight, Plus, Boxes, IndianRupee, Settings as SettingsIcon, ChevronDown
} from 'lucide-react'
import './App.css'
import { apiRequest, API_BASE_URL } from './api'
import StockWiseHome from './components/StockWiseHome'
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
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('stockwise-theme') === 'dark')
  const [activePage, setActivePage] = useState('Home')
  const [search, setSearch] = useState('')
  const [moreOpen, setMoreOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const [notificationState, setNotificationState] = useState({ items: [], low_stock_product_count: 0 })
  const [streamConnected, setStreamConnected] = useState(false)
  const profiles = [
    { name: 'Admin', email: 'admin@stockwise.local' },
    { name: 'Manager', email: 'manager@stockwise.local' },
    { name: 'Staff', email: 'staff@stockwise.local' },
  ]
  const [profile, setProfile] = useState(() => {
    try { return JSON.parse(localStorage.getItem('stockwise-profile')) || profiles[0] } catch { return profiles[0] }
  })
  const [signedIn, setSignedIn] = useState(() => localStorage.getItem('stockwise-signed-in') !== 'false')
  const changeSession = next => {
    localStorage.setItem('stockwise-signed-in', String(next))
    setSignedIn(next)
  }

  const [dashboard, setDashboard] = useState(null)
  const [dashboardLoading, setDashboardLoading] = useState(true)
  const [dashboardError, setDashboardError] = useState('')
  const [products, setProducts] = useState([])
  const [sales, setSales] = useState([])
  const [purchases, setPurchases] = useState([])
  const [suppliers, setSuppliers] = useState([])

  const loadDashboard = useCallback(async () => {
    setDashboardLoading(true)
    setDashboardError('')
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
      setDashboardError(error.message || 'The API is unavailable.')
    } finally {
      setDashboardLoading(false)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem('stockwise-theme', darkMode ? 'dark' : 'light')
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light'
  }, [darkMode])

  useEffect(() => {
    localStorage.setItem('stockwise-profile', JSON.stringify(profile))
  }, [profile])

  useEffect(() => {
    const stream = new EventSource(`${API_BASE_URL}/notifications/stream`)
    stream.onopen = () => setStreamConnected(true)
    stream.onerror = () => setStreamConnected(false)
    stream.addEventListener('notifications', event => {
      try {
        setNotificationState(JSON.parse(event.data))
        void loadDashboard()
      } catch (error) {
        console.error('Could not read live notification:', error)
      }
    })
    return () => stream.close()
  }, [loadDashboard])

  useEffect(() => {
    if (activePage !== 'Home') return undefined
    const timer = window.setTimeout(() => { void loadDashboard() }, 0)
    return () => window.clearTimeout(timer)
  }, [activePage, loadDashboard])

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
      value: Number(dashboard?.low_stock_product_count ?? lowStockProducts.length).toLocaleString('en-IN'),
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
      <main className="main-content">
        <header className="world-topbar">
          <button className="wordmark" onClick={() => setActivePage('Home')} aria-label="Go to StockWise home">
            <span className="wordmark-cube"><Package size={52} strokeWidth={1.8} /></span>
            <span className="wordmark-copy"><strong>StockWise</strong><small>Inventory Management</small></span>
          </button>

          <div className="topbar-welcome">
            <span>{activePage === 'Home' ? '' : 'STOCKWISE  /  WORKSPACE'}</span>
            <strong>{activePage === 'Home' ? `Welcome back, ${profile.name}!` : activePage}</strong>
            <p>Manage your inventory, sales and business all in one place.</p>
          </div>

          <div className="topbar-actions">
            <button className="header-icon-button notification-button" title="View live stock notifications" aria-label={`View ${notificationState.low_stock_product_count} live stock notifications`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(value => !value)}>
              <Bell size={19} />
              {notificationState.low_stock_product_count > 0 && <span className="notification-count">{notificationState.low_stock_product_count}</span>}
            </button>
            {notificationsOpen && (
              <div className="notification-menu" role="dialog" aria-label="Live notifications">
                <div className="notification-menu-heading">
                  <div><strong>Stock alerts</strong><small className={streamConnected ? 'live-status connected' : 'live-status'}>{streamConnected ? 'Live from backend' : 'Reconnecting…'}</small></div>
                  <span>{notificationState.items?.length || 0}</span>
                </div>
                {notificationState.items?.length ? notificationState.items.map(item => (
                  <button className="notification-item" key={item.product_id} onClick={() => { setActivePage('Inventory'); setNotificationsOpen(false) }}>
                    <AlertTriangle size={17} />
                    <span><strong>{item.product_name}</strong><small>{item.stock_quantity} in stock · threshold {item.threshold}</small></span>
                  </button>
                )) : <p className="notification-empty">No low-stock alerts right now.</p>}
                <button className="notification-view-all" onClick={() => { setActivePage('Dashboard'); setNotificationsOpen(false) }}>Open dashboard</button>
              </div>
            )}

            <div className="profile-menu-wrap">
              <button className="profile-chip" onClick={() => setMoreOpen(value => !value)} aria-label="Open account and workspace menu" aria-expanded={moreOpen}>
                <span>{signedIn ? profile.name.slice(0, 1).toUpperCase() : '·'}</span><ChevronDown size={16} />
              </button>
              {moreOpen && (
                <div className="profile-menu" role="menu" aria-label="Account and workspace menu">
                  <div className="profile-menu-account"><strong>{signedIn ? profile.name : 'Signed out'}</strong><small>{signedIn ? profile.email : 'Local profile'}</small></div>
                  <button role="menuitem" onClick={() => { setActivePage('Settings'); setMoreOpen(false) }}><UserRound size={17} /><span>Account settings</span></button>
                  {navigation.map(({ name, icon: Icon }) => (
                    <button key={name} role="menuitem" onClick={() => { setActivePage(name); setMoreOpen(false) }}>
                      <Icon size={17} /><span>{name}</span>
                    </button>
                  ))}
                  <button role="menuitem" onClick={() => { changeSession(!signedIn); setMoreOpen(false) }}>{signedIn ? <LogOut size={17} /> : <LogIn size={17} />}<span>{signedIn ? 'Sign out' : 'Sign in locally'}</span></button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className={`page-content ${activePage === 'Home' ? 'home-page-content' : ''}`}>
          {activePage === 'Home' ? (
            <StockWiseHome
              dashboard={dashboard}
              loading={dashboardLoading}
              error={dashboardError}
              onRetry={loadDashboard}
              onNavigate={page => {
                setActivePage(page)
                setMoreOpen(false)
              }}
            />
          ) : activePage === 'Dashboard' ? (
            <>
              <section className="welcome-section">
                <div>
                  <span className="eyebrow">BUSINESS CONTROL ROOM</span>
                  <h1>Dashboard <span>overview</span></h1>
                  <p>Your inventory, sales and operations at a glance.</p>
                </div>
                <div className="dashboard-heading-actions">
                  <label className="dashboard-search">
                    <Search size={17} aria-hidden="true" />
                    <input
                      aria-label="Search dashboard products"
                      type="search"
                      placeholder="Search products…"
                      value={search}
                      onChange={event => setSearch(event.target.value)}
                    />
                  </label>
                  <button className="primary-button" onClick={() => setActivePage('Inventory')}>
                    <Plus size={18} /> Manage Inventory
                  </button>
                </div>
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
          ) : activePage === 'Settings' ? (
            <section className="settings-page">
              <div className="settings-heading">
                <span className="eyebrow">PREFERENCES</span>
                <h1>Settings</h1>
                <p>Adjust the appearance of your StockWise workspace.</p>
              </div>
              <article className="settings-card">
                <div className="settings-card-icon"><SettingsIcon size={21} /></div>
                <div className="settings-card-copy">
                  <strong>Appearance</strong>
                  <span>{darkMode ? 'Dark theme' : 'Light theme'}</span>
                </div>
                <button className="secondary-button" onClick={() => setDarkMode(value => !value)}>
                  {darkMode ? <Sun size={17} /> : <Moon size={17} />}
                  Switch to {darkMode ? 'light' : 'dark'} theme
                </button>
              </article>
              <article className="settings-card account-settings-card">
                <div className="settings-card-icon"><UserRound size={21} /></div>
                <div className="settings-card-copy">
                  <strong>Account profile</strong>
                  <span>Local profile controls · no password authentication is configured</span>
                </div>
                <label className="account-select-label">Switch profile
                  <select aria-label="Switch local account profile" value={profile.name} onChange={event => setProfile(profiles.find(item => item.name === event.target.value) || profiles[0])}>
                    {profiles.map(item => <option key={item.name} value={item.name}>{item.name} · {item.email}</option>)}
                  </select>
                </label>
                <button className="secondary-button" onClick={() => changeSession(!signedIn)}>
                  {signedIn ? <LogOut size={17} /> : <LogIn size={17} />}{signedIn ? 'Sign out' : 'Sign in locally'}
                </button>
              </article>
            </section>
          ) : (
            <section className="placeholder-panel">
              <div className="placeholder-icon"><Boxes size={32} /></div>
              <h2>{activePage}</h2>
              <p>This section is ready for development. We'll connect it to your inventory APIs next.</p>
              <button className="primary-button" onClick={() => setActivePage('Home')}>Back to StockWise home</button>
            </section>
          )}
        </div>
      </main>

      {!signedIn && <div className="signed-out-overlay"><section className="signed-out-card"><div className="settings-card-icon"><UserRound size={24} /></div><h1>Choose a local profile</h1><p>This workspace stores profile selection in this browser. It does not authenticate users.</p><label>Profile<select value={profile.name} onChange={event => setProfile(profiles.find(item => item.name === event.target.value) || profiles[0])}>{profiles.map(item => <option key={item.name} value={item.name}>{item.name} · {item.email}</option>)}</select></label><button className="primary-button" onClick={() => changeSession(true)}><Check size={17} />Continue as {profile.name}</button></section></div>}

      {activePage !== 'Home' && <nav className="bottom-navigation" aria-label="Main navigation">
        {[
          { name: 'Home', icon: HomeIcon },
          { name: 'Inventory', icon: Package },
          { name: 'Categories', icon: Tags },
          { name: 'Sales', icon: ShoppingCart },
          { name: 'Reports', icon: BarChart3 },
          { name: 'Settings', icon: SettingsIcon },
        ].map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={`bottom-nav-item ${activePage === name ? 'active' : ''}`}
            aria-current={activePage === name ? 'page' : undefined}
            onClick={() => {
              setActivePage(name)
              setMoreOpen(false)
            }}
          >
            <Icon size={20} strokeWidth={2.1} />
            <span>{name}</span>
          </button>
        ))}
      </nav>}
    </div>
  )
}

export default App
