
import { useState, useEffect, useCallback } from 'react'
import {
  Home as HomeIcon, LayoutDashboard, Package, ShoppingCart, ShoppingBag,
  Tags, Truck, BarChart3, Search, Bell,
  Moon, Sun, AlertTriangle, LogIn, LogOut, UserRound, Check,
  ArrowUpRight, Plus, Boxes, IndianRupee, Settings as SettingsIcon, ChevronDown, Menu, X
} from 'lucide-react'
import './App.css'
import './WorkspaceTheme.css'
import { apiRequest, API_BASE_URL } from './api'
import StockWiseHome from './components/StockWiseHome'
import ProductImage from './components/ProductImage'
import Inventory from './pages/Inventory'
import Sales from './pages/Sales'
import Purchases from './pages/Purchases'
import Categories from './pages/Categories'
import Suppliers from './pages/Suppliers'
import Reports from './pages/Reports'
import { TrendChart, RankingChart, DistributionChart } from './components/InteractiveCharts'
import { periodRange } from './chartDates'

const navigation = [
  { name: 'Dashboard', icon: LayoutDashboard },
  { name: 'Inventory', icon: Package },
  { name: 'Sales', icon: ShoppingCart },
  { name: 'Purchases', icon: ShoppingBag },
  { name: 'Categories', icon: Tags },
  { name: 'Suppliers', icon: Truck },
  { name: 'Reports', icon: BarChart3 },
]
const businessNames = {
  grocery: 'Grocery / Supermarket',
  stationery: 'Stationery / Bookshop',
  hardware: 'Hardware / Electrical Store',
  beauty: 'Cosmetics / Beauty Store',
  existing: 'Existing workspace',
}
const alertKey = item => `${item.product_id}:${item.stock_quantity}:${item.threshold}`
const pageFromLocation = () => {
  try {
    const name = decodeURIComponent(window.location.hash.slice(1))
    return ['Home', 'Settings', ...navigation.map(item => item.name)].includes(name) ? name : 'Home'
  } catch { return 'Home' }
}

function App() {
  const [darkMode, setDarkMode] = useState(() => localStorage.getItem('stockwise-theme') === 'dark')
  const [activePage, setActivePageState] = useState(pageFromLocation)
  const [inventoryInitialStockFilter, setInventoryInitialStockFilter] = useState('All stock')
  const [inventoryInitialCategory, setInventoryInitialCategory] = useState('All')
  const [inventoryInitialSearch, setInventoryInitialSearch] = useState('')
  const [pageIntent, setPageIntent] = useState('')
  const [transactionRange, setTransactionRange] = useState(null)
  const [moreOpen, setMoreOpen] = useState(false)
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [notificationsOpen, setNotificationsOpen] = useState(false)
  const setActivePage = useCallback(page => {
    if (pageFromLocation() !== page) window.history.pushState(null, '', page === 'Home' ? window.location.pathname + window.location.search : '#' + page)
    setActivePageState(page)
    setPageIntent('')
    setTransactionRange(null)
    setInventoryInitialStockFilter('All stock')
    setInventoryInitialCategory('All')
    setInventoryInitialSearch('')
    setMoreOpen(false)
    setSidebarOpen(false)
    setNotificationsOpen(false)
    window.scrollTo({ top: 0, behavior: 'instant' })
  }, [])
  useEffect(() => {
    const onHistory = () => { setActivePageState(pageFromLocation()); window.scrollTo(0, 0) }
    window.addEventListener('popstate', onHistory)
    window.addEventListener('hashchange', onHistory)
    return () => { window.removeEventListener('popstate', onHistory); window.removeEventListener('hashchange', onHistory) }
  }, [])
  const openChartRecords = (period, kind) => {
    const range = periodRange(period)
    if (!range) return
    setActivePage(kind === 'sales' ? 'Sales' : 'Purchases')
    setTransactionRange(range)
  }
  const [search, setSearch] = useState('')
  const [notificationState, setNotificationState] = useState({ items: [], low_stock_product_count: 0 })
  const [notificationMeta, setNotificationMeta] = useState(() => {
    try { return JSON.parse(localStorage.getItem('stockwise-alerts')) || {} } catch { return {} }
  })
  const [streamConnected, setStreamConnected] = useState(false)
  const [businessProfile, setBusinessProfile] = useState(() => localStorage.getItem('stockwise-business-profile') || 'grocery')
  const [demoProfiles, setDemoProfiles] = useState([])
  const [demoBusy, setDemoBusy] = useState(false)
  const [demoMessage, setDemoMessage] = useState('')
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
  const [dashboardAnalytics, setDashboardAnalytics] = useState(null)
  const [dashboardPeriod, setDashboardPeriod] = useState('all')
  const [dashboardAnalyticsLoading, setDashboardAnalyticsLoading] = useState(false)
  const [dashboardAnalyticsError, setDashboardAnalyticsError] = useState('')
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
          imageUrl: p.image_url,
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

  const loadDashboardAnalytics = useCallback(async () => {
    setDashboardAnalyticsLoading(true)
    setDashboardAnalyticsError('')
    try {
      const days = dashboardPeriod === '30' ? 30 : dashboardPeriod === '90' ? 90 : 0
      const from = new Date(Date.now() - (days - 1) * 86400000).toISOString().slice(0, 10)
      setDashboardAnalytics(await apiRequest('/reports' + (days ? '?from=' + from : '')))
    } catch (error) {
      setDashboardAnalytics(null)
      setDashboardAnalyticsError(error.message || 'Dashboard analytics are unavailable.')
    } finally {
      setDashboardAnalyticsLoading(false)
    }
  }, [dashboardPeriod])

  useEffect(() => {
    localStorage.setItem('stockwise-theme', darkMode ? 'dark' : 'light')
    document.documentElement.style.colorScheme = darkMode ? 'dark' : 'light'
  }, [darkMode])

  useEffect(() => {
    localStorage.setItem('stockwise-profile', JSON.stringify(profile))
  }, [profile])

  useEffect(() => {
    localStorage.setItem('stockwise-alerts', JSON.stringify(notificationMeta))
  }, [notificationMeta])

  useEffect(() => {
    localStorage.setItem('stockwise-business-profile', businessProfile)
    void apiRequest('/business-profiles').then(result => setDemoProfiles(result.profiles || [])).catch(error => setDemoMessage(error.message))
  }, [businessProfile])

  useEffect(() => {
    const stream = new EventSource(`${API_BASE_URL}/notifications/stream?profile=${encodeURIComponent(businessProfile)}`)
    stream.onopen = () => setStreamConnected(true)
    stream.onerror = () => setStreamConnected(false)
    stream.addEventListener('notifications', event => {
      try {
        const snapshot = JSON.parse(event.data)
        setNotificationState(snapshot)
        setNotificationMeta(previous => {
          const existing = previous[businessProfile] || {}
          const current = Object.fromEntries((snapshot.items || []).map(item => {
            const key = alertKey(item)
            return [key, existing[key] || { firstSeen: new Date().toISOString(), read: false }]
          }))
          return JSON.stringify(existing) === JSON.stringify(current) ? previous : { ...previous, [businessProfile]: current }
        })
        void loadDashboard()
      } catch (error) {
        console.error('Could not read live notification:', error)
      }
    })
    return () => stream.close()
  }, [loadDashboard, businessProfile])

  const alerts = notificationState.items || []
  const unreadCount = alerts.filter(item => !notificationMeta[businessProfile]?.[alertKey(item)]?.read).length
  const markAlertsRead = items => setNotificationMeta(previous => {
    const current = { ...(previous[businessProfile] || {}) }
    for (const item of items) {
      const key = alertKey(item)
      current[key] = { firstSeen: current[key]?.firstSeen || new Date().toISOString(), read: true }
    }
    return { ...previous, [businessProfile]: current }
  })

  const manageDemoData = async action => {
    if (action === 'reset' && !window.confirm('Reset only this isolated demo profile? Its demo records will be replaced. Your existing workspace and other profiles are not affected.')) return
    setDemoBusy(true)
    setDemoMessage('')
    try {
      const result = await apiRequest(`/business-profiles/${businessProfile}/demo-data`, { method: 'POST', body: { action } })
      setDemoMessage(`${result.already_loaded ? 'Demo data was already loaded.' : action === 'reset' ? 'Demo profile reset and reloaded.' : 'Demo data loaded.'} ${result.counts.products} products, ${result.counts.categories} categories, ${result.counts.suppliers} suppliers, ${result.counts.purchases} purchases and ${result.counts.sales} sales.`)
      await loadDashboard()
      await loadDashboardAnalytics()
      const refreshed = await apiRequest('/business-profiles')
      setDemoProfiles(refreshed.profiles || [])
    } catch (error) {
      setDemoMessage(error.message || 'Could not manage demo data.')
    } finally {
      setDemoBusy(false)
    }
  }

  useEffect(() => {
    if (activePage !== 'Home' && activePage !== 'Dashboard') return undefined
    const timer = window.setTimeout(() => { void loadDashboard() }, 0)
    return () => window.clearTimeout(timer)
  }, [activePage, loadDashboard])

  useEffect(() => {
    if (activePage !== 'Dashboard') return undefined
    const timer = window.setTimeout(() => { void loadDashboardAnalytics() }, 0)
    return () => window.clearTimeout(timer)
  }, [activePage, loadDashboardAnalytics])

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
  const totalStockUnits = Number(dashboard?.total_stock_units || 0)
  const stockCostValue = Number(dashboard?.stock_summary?.stock_cost_value || 0)

  const stats = [
    {
      label: 'Total Products',
      value: totalProducts.toLocaleString('en-IN'),
      icon: Package,
      color: 'purple', page: 'Inventory'
    },
    {
      label: 'Total Sales',
      value: `₹${totalSales.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      color: 'green', page: 'Sales'
    },
    {
      label: 'Total Purchases',
      value: `₹${totalPurchases.toLocaleString('en-IN')}`,
      icon: ShoppingBag,
      color: 'blue', page: 'Purchases'
    },
    {
      label: 'Stock Quantity',
      value: totalStockUnits.toLocaleString('en-IN'),
      icon: Boxes,
      color: 'sage', page: 'Inventory'
    },
    {
      label: 'Inventory Cost Value',
      value: `₹${stockCostValue.toLocaleString('en-IN')}`,
      icon: IndianRupee,
      color: 'sage', page: 'Inventory'
    },
    {
      label: 'Low Stock Products',
      value: Number(dashboard?.low_stock_product_count ?? lowStockProducts.length).toLocaleString('en-IN'),
      icon: AlertTriangle,
      color: 'orange', page: 'Inventory', stockFilter: 'Low / Out of Stock'
    },
  ]

  const transactions = [
    ...sales.map(s => ({
      id: `SAL-${s.sale_id}`,
      name: s.item_name,
      amount: Number(s.total_amount),
      type: 'Sale',
      status: 'Completed',
      date: s.timestamp ? new Date(s.timestamp).toLocaleString('en-IN') : 'Date unavailable',
      sortDate: s.timestamp ? Date.parse(s.timestamp) || 0 : 0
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
        date: p.timestamp ? new Date(p.timestamp).toLocaleString('en-IN') : 'Date unavailable',
        sortDate: p.timestamp ? Date.parse(p.timestamp) || 0 : 0
      }
    })
  ].sort((a, b) => b.sortDate - a.sortDate).slice(0, 6)

  const chartGrouping = dashboardPeriod === '30' ? 'weekly' : 'monthly'
  const monthlyAnalytics = dashboardAnalytics?.time_series?.[chartGrouping] || []
  const categoryDistribution = Object.entries(products.reduce((counts, product) => {
    counts[product.category] = (counts[product.category] || 0) + 1
    return counts
  }, {})).map(([name, count]) => ({ name, count })).sort((a, b) => b.count - a.count)

  return (
    <div className={`app-shell ${darkMode ? 'dark' : 'light'} ${activePage !== 'Home' ? 'internal-workspace' : ''}`}>
      {activePage !== 'Home' && (
        <>
          {sidebarOpen && <button className="workspace-sidebar-backdrop" aria-label="Close navigation" onClick={() => setSidebarOpen(false)} />}
          <aside className={`workspace-sidebar${sidebarOpen ? ' open' : ''}`} aria-label="Workspace navigation">
            <button className="workspace-brand" onClick={() => { setActivePage('Home'); setSidebarOpen(false) }}>
              <span><Package size={21} /></span><strong>StockWise</strong>
            </button>
            <div className="workspace-sidebar-section">WORKSPACE</div>
            <nav className="workspace-navigation" aria-label="Modules">
              {[{ name: 'Dashboard', icon: LayoutDashboard }, ...navigation.slice(1), { name: 'Settings', icon: SettingsIcon }].map(({ name, icon: Icon }) => (
                <button key={name} className={`workspace-nav-item${activePage === name ? ' active' : ''}`} aria-current={activePage === name ? 'page' : undefined} onClick={() => { setActivePage(name); setSidebarOpen(false) }}>
                  <Icon size={18} /><span>{name}</span>
                  {name === 'Dashboard' && notificationState.low_stock_product_count > 0 && <small>{notificationState.low_stock_product_count}</small>}
                </button>
              ))}
            </nav>
            <div className="workspace-sidebar-footer">
              <span className="workspace-profile-avatar">{profile.name.slice(0, 1).toUpperCase()}</span>
              <span><strong>{profile.name}</strong><small>{signedIn ? businessNames[businessProfile] || 'Existing workspace' : 'Signed out'}</small></span>
              <button title="Open settings" aria-label="Open settings" onClick={() => { setActivePage('Settings'); setSidebarOpen(false) }}><SettingsIcon size={17} /></button>
            </div>
          </aside>
        </>
      )}
      <main className="main-content">
        <header className="world-topbar">
          {activePage !== 'Home' && <button className="workspace-menu-toggle" aria-label={sidebarOpen ? 'Close navigation' : 'Open navigation'} onClick={() => setSidebarOpen(value => !value)}>{sidebarOpen ? <X size={20} /> : <Menu size={20} />}</button>}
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
            <button className="header-icon-button notification-button" title="View live stock notifications" aria-label={`View ${unreadCount} unread stock notifications`} aria-expanded={notificationsOpen} onClick={() => setNotificationsOpen(value => !value)}>
              <Bell size={19} />
              {unreadCount > 0 && <span className="notification-count">{unreadCount}</span>}
            </button>
            {notificationsOpen && (
              <div className="notification-menu" role="dialog" aria-label="Live notifications">
                <div className="notification-menu-heading">
                  <div><strong>Stock alerts</strong><small className={streamConnected ? 'live-status connected' : 'live-status'}>{streamConnected ? 'Live from backend' : 'Reconnecting…'}</small></div>
                  <span>{notificationState.items?.length || 0}</span>
                </div>
                {unreadCount > 0 && <button className="notification-mark-read" onClick={() => markAlertsRead(alerts)}>Mark all as read</button>}
                {notificationState.items?.length ? notificationState.items.map(item => (
                  <button className={`notification-item${Number(item.stock_quantity) === 0 ? ' out-of-stock' : ''}`} key={item.product_id} onClick={() => { markAlertsRead([item]); setActivePage('Inventory'); setInventoryInitialSearch(item.product_name); setNotificationsOpen(false) }}>
                    <ProductImage className="notification-thumb" url={products.find(product => product.id === item.product_id)?.imageUrl} />
                    <span><strong>{!notificationMeta[businessProfile]?.[alertKey(item)]?.read && <i className="alert-unread" />} {item.product_name}</strong><small>{Number(item.stock_quantity) === 0 ? 'Out of stock' : `${item.stock_quantity} units · threshold ${item.threshold}`}</small>{notificationMeta[businessProfile]?.[alertKey(item)]?.firstSeen && <small>First seen {new Date(notificationMeta[businessProfile][alertKey(item)].firstSeen).toLocaleString('en-IN')}</small>}</span>
                    <em>{Number(item.stock_quantity) === 0 ? 'Out' : 'Low'}</em>
                  </button>
                )) : <p className="notification-empty">No low-stock alerts right now.</p>}
                <button className="notification-view-all" onClick={() => { setActivePage('Inventory'); setNotificationsOpen(false) }}>Review inventory</button>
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
                  <span className="eyebrow">{businessNames[businessProfile] || 'Existing workspace'} · {new Date().toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })}</span>
                  <h1>Business <span>overview</span></h1>
                  <p>Track trading activity and stock health in your active workspace.</p>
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

              {dashboardLoading && !dashboard && <div className="module-loading" role="status">Loading current business data…</div>}
              {dashboardError && !dashboard && <div className="module-error" role="alert"><span>{dashboardError}</span><button className="secondary-button" onClick={() => void loadDashboard()}>Retry</button></div>}
              {dashboard && <>
              <section className="stats-grid dashboard-summary-band" aria-label="Business totals">
                {stats.filter(stat => ['Total Products', 'Total Sales', 'Total Purchases', 'Low Stock Products'].includes(stat.label)).map(({ label, value, icon: Icon, color, page, stockFilter }) => (
                  <button type="button" className="stat-card" key={label} aria-label={`Open ${label} in ${page}`} onClick={() => { setActivePage(page); setInventoryInitialStockFilter(stockFilter || 'All stock') }}>
                    <div className="stat-top">
                      <div className={`stat-icon ${color}`}>
                        <Icon size={21} />
                      </div>
                    </div>
                    <p>{label}</p>
                    <h2>{value}</h2>
                    <span className="stat-caption">View {page.toLowerCase()} <ArrowUpRight size={12} /></span>
                  </button>
                ))}
              </section>

              <section className="dashboard-quick-actions" aria-label="Quick actions">
                <strong>Quick actions</strong>
                {[
                  ['Add product', 'Inventory', true],
                  ['Record sale', 'Sales', true],
                  ['Record purchase', 'Purchases', true],
                  ['View inventory', 'Inventory', false],
                  ['View reports', 'Reports', false]
                ].map(([label, page, isNew]) => <button key={label} className="secondary-button" onClick={() => { setActivePage(page); if (isNew) setPageIntent('new') }}>{label}</button>)}
              </section>
              <section className="stock-health-section" aria-label="Stock health">
                <div><h3>Stock health</h3><p>Current availability across your inventory</p></div>
                <div className="stock-health-bar" aria-hidden="true">
                  {['In Stock', 'Low Stock', 'Out of Stock'].map((status, index) => <span key={status} className={'health-segment health-' + index} style={{ flex: products.filter(p => p.status === status).length }} />)}
                </div>
                <div className="stock-health-links">
                  {['In Stock', 'Low Stock', 'Out of Stock'].map((status, index) => <button key={status} onClick={() => { setActivePage('Inventory'); setInventoryInitialStockFilter(status) }}><i className={'health-dot health-' + index} />{status} <strong>{products.filter(p => p.status === status).length}</strong></button>)}
                </div>
              </section>

              {dashboardAnalyticsLoading && <div className="module-loading" role="status">Loading sales and purchase trends…</div>}
              {dashboardAnalyticsError && <div className="module-error" role="alert"><span>{dashboardAnalyticsError}</span><button className="secondary-button" onClick={() => void loadDashboardAnalytics()}>Retry analytics</button></div>}
              <div className="dashboard-period"><label>Trend period <select value={dashboardPeriod} onChange={event => setDashboardPeriod(event.target.value)}><option value="all">All recorded dates</option><option value="90">Last 90 days</option><option value="30">Last 30 days</option></select></label></div>
              {dashboardAnalytics && <section className="dashboard-trends" aria-label="Business trends">
                <TrendChart title={'Sales trend · ' + chartGrouping} data={monthlyAnalytics} mode="sales" onSelect={openChartRecords} />
                <TrendChart title={'Sales vs. purchases · ' + chartGrouping} data={monthlyAnalytics} mode="comparison" onSelect={openChartRecords} />
              </section>}
              {dashboardAnalytics?.unknown_timestamp_sales_count > 0 || dashboardAnalytics?.unknown_timestamp_purchases_count > 0
                ? <p className="dashboard-data-note">Historical transactions without timestamps are included in totals but cannot appear in dated trends.</p>
                : null}

              <div className="dashboard-trends dashboard-distributions">
                <RankingChart products={dashboardAnalytics?.top_selling_products?.slice(0, 5) || []} onSelect={name => { setActivePage('Inventory'); setInventoryInitialSearch(name) }} />
                <DistributionChart title="Inventory by category" items={categoryDistribution} onSelect={name => { setActivePage('Inventory'); setInventoryInitialCategory(name) }} />
              </div>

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
                                <ProductImage className="catalog-thumb" url={product.imageUrl} />
                                <div>
                                  <strong>{product.name}</strong>
                                  <span>Product ID {product.id}</span>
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
                        <ProductImage className="catalog-thumb" url={product.imageUrl} />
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
                        <th>RECORDED</th>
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
              </>}
            </>
          ) : activePage === 'Inventory' ? (
            <Inventory initialStockFilter={inventoryInitialStockFilter} initialCategory={inventoryInitialCategory} initialSearch={inventoryInitialSearch} initialOpenForm={pageIntent === 'new'} />
          ) : activePage === 'Sales' ? (
            <Sales initialOpenForm={pageIntent === 'new'} initialRange={transactionRange} />
          ) : activePage === 'Purchases' ? (
            <Purchases initialOpenForm={pageIntent === 'new'} initialRange={transactionRange} />
          ) : activePage === 'Categories' ? (
            <Categories onViewInventory={name => { setActivePage('Inventory'); setInventoryInitialCategory(name) }} />
          ) : activePage === 'Suppliers' ? (
            <Suppliers />
          ) : activePage === 'Reports' ? (
            <Reports onChartSelect={openChartRecords} />
          ) : activePage === 'Settings' ? (
            <section className="settings-page">
              <div className="settings-heading">
                <span className="eyebrow">PREFERENCES</span>
                <h1>Settings</h1>
                <p>Adjust the appearance and active business data for this workspace.</p>
              </div>
              <article className="settings-card business-profile-settings">
                <div className="settings-card-icon"><Boxes size={21} /></div>
                <div className="settings-card-copy"><strong>Business profile</strong><span>Each simulated profile has its own isolated database. The existing workspace remains separate.</span></div>
                <label className="account-select-label">Active business
                  <select aria-label="Active business profile" value={businessProfile} onChange={event => {
                    setBusinessProfile(event.target.value)
                    setDashboard(null)
                    setDashboardAnalytics(null)
                    setProducts([])
                    setNotificationState({ items: [], low_stock_product_count: 0 })
                    setDemoMessage('')
                  }}>
                    <option value="existing">Existing workspace · real local data</option>
                    {demoProfiles.map(item => <option key={item.id} value={item.id}>{item.name} · simulated</option>)}
                  </select>
                </label>
              </article>
              {businessProfile !== 'existing' && (() => {
                const selectedDemo = demoProfiles.find(item => item.id === businessProfile)
                const status = selectedDemo?.status
                return <article className="settings-card demo-data-settings">
                  <div className="settings-card-icon"><Package size={21} /></div>
                  <div className="settings-card-copy"><strong>Simulated demo data</strong><span>{status?.seeded ? `${status.counts.products} products · ${status.counts.categories} categories · ${status.counts.suppliers} suppliers · ${status.counts.purchases} purchases · ${status.counts.sales} sales` : 'Not loaded. Loading creates clearly labeled sample data only in this profile database.'}</span></div>
                  <button className="primary-button" disabled={demoBusy} onClick={() => void manageDemoData('load')}>{demoBusy ? 'Working…' : status?.seeded ? 'Check loaded data' : 'Load demo data'}</button>
                  {status?.seeded && <button className="secondary-button" disabled={demoBusy} onClick={() => void manageDemoData('reset')}>Reset this demo</button>}
                </article>
              })()}
              {demoMessage && <p className="settings-feedback" role="status">{demoMessage}</p>}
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
          { name: 'Sales', icon: ShoppingCart },
          { name: 'Menu', icon: Menu },
        ].map(({ name, icon: Icon }) => (
          <button
            key={name}
            className={`bottom-nav-item ${activePage === name ? 'active' : ''}`}
            aria-current={activePage === name ? 'page' : undefined}
            onClick={() => {
              if (name === 'Menu') { setSidebarOpen(value => !value); return }
              setActivePage(name)
              setSidebarOpen(false)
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
