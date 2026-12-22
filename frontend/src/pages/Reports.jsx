import { useCallback, useEffect, useMemo, useState } from 'react'
import { AlertTriangle, CalendarDays, IndianRupee, Package, ShoppingBag, ShoppingCart } from 'lucide-react'
import { apiRequest } from '../api'
import ProductImage from '../components/ProductImage'
import { TrendChart } from '../components/InteractiveCharts'

const money = value => `₹${Number(value || 0).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const utcDate = date => `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}-${String(date.getUTCDate()).padStart(2, '0')}`

function Reports({ onChartSelect }) {
  const [range, setRange] = useState('30d')
  const [customFrom, setCustomFrom] = useState('')
  const [customTo, setCustomTo] = useState('')
  const [grouping, setGrouping] = useState('daily')
  const [reportData, setReportData] = useState(null)
  const [productImages, setProductImages] = useState({})
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const queryRange = useMemo(() => {
    const today = new Date()
    const to = utcDate(today)
    const fromDate = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()))
    if (range === 'today') return { from: to, to }
    if (range === '7d' || range === '30d') {
      fromDate.setDate(fromDate.getDate() - (range === '7d' ? 6 : 29))
      return { from: utcDate(fromDate), to }
    }
    return { from: customFrom, to: customTo }
  }, [range, customFrom, customTo])

  const loadReports = useCallback(async () => {
    if (range === 'custom' && (!queryRange.from || !queryRange.to)) {
      setReportData(null)
      setLoading(false)
      setError('Choose both dates to view a custom report.')
      return
    }
    if (queryRange.from && queryRange.to && queryRange.from > queryRange.to) {
      setReportData(null)
      setLoading(false)
      setError('The start date must be on or before the end date.')
      return
    }
    setLoading(true)
    setError('')
    try {
      const params = new URLSearchParams()
      if (queryRange.from) params.set('from', queryRange.from)
      if (queryRange.to) params.set('to', queryRange.to)
      const [report, products] = await Promise.all([
        apiRequest(`/reports${params.size ? `?${params}` : ''}`),
        apiRequest('/products')
      ])
      setReportData(report)
      setProductImages(Object.fromEntries(products.map(product => [product.product_id, product.image_url])))
    } catch (err) {
      setReportData(null)
      setError(err.message || 'Unable to load reports.')
    } finally {
      setLoading(false)
    }
  }, [queryRange, range])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadReports() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadReports])

  const periodData = reportData?.time_series?.[grouping] || []
  const sales = reportData?.sales_summary || {}
  const purchases = reportData?.purchase_summary || {}
  const stock = reportData?.stock_summary || {}
  const lowStock = reportData?.low_stock_summary || { product_count: 0, products: [] }
  const productsById = new Map()
  for (const product of reportData?.product_sales_summary || []) {
    productsById.set(product.product_id, { ...product, quantity_purchased: 0, purchase_amount: 0 })
  }
  for (const product of reportData?.product_purchase_summary || []) {
    const current = productsById.get(product.product_id) || { product_id: product.product_id, product_name: product.product_name, quantity_sold: 0, sales_amount: 0 }
    current.quantity_purchased = product.quantity_purchased
    current.purchase_amount = product.purchase_amount
    current.purchase_transactions = product.purchase_transactions
    productsById.set(product.product_id, current)
  }
  const productRows = [...productsById.values()]
  const rangeLabel = range === 'today' ? 'Today' : range === '7d' ? 'Last 7 days' : range === '30d' ? 'Last 30 days' : 'Custom range'

  return (
    <div className="reports-page">
      <div className="reports-heading">
        <div><h1>Reports & Analytics</h1><p>Explore sales, purchases, and product activity from your recorded transactions.</p></div>
        <span className="reports-live-mark"><span />Live database data</span>
      </div>

      <section className="panel report-filter-panel" aria-label="Report date filters">
        <div className="report-filter-title"><CalendarDays size={18} /><strong>Report period</strong></div>
        <div className="report-range-options">
          {[['today', 'Today'], ['7d', 'Last 7 Days'], ['30d', 'Last 30 Days'], ['custom', 'Custom Range']].map(([value, label]) => <button key={value} className={range === value ? 'selected' : ''} onClick={() => setRange(value)} aria-pressed={range === value}>{label}</button>)}
        </div>
        {range === 'custom' && <div className="report-custom-dates"><label>Start date<input type="date" value={customFrom} max={customTo || undefined} onChange={event => setCustomFrom(event.target.value)} /></label><label>End date<input type="date" value={customTo} min={customFrom || undefined} onChange={event => setCustomTo(event.target.value)} /></label></div>}
        <span className="report-active-range">{rangeLabel}{queryRange.from && queryRange.to ? ` · ${queryRange.from} to ${queryRange.to} UTC` : ' · UTC calendar days'}</span>
      </section>

      {error && <div className="report-message" role="alert">{error}</div>}
      {loading && <div className="report-loading" role="status">Loading analytics for this period…</div>}

      {!loading && reportData && <>
        {(reportData.unknown_timestamp_sales_count > 0 || reportData.unknown_timestamp_purchases_count > 0) && <div className="report-undated-note"><AlertTriangle size={17} /><span><strong>Some historical transactions have no date.</strong> They remain in unfiltered totals, but cannot appear on dated charts or date-filtered totals. Undated sales: {reportData.unknown_timestamp_sales_count}; undated purchases: {reportData.unknown_timestamp_purchases_count}.</span></div>}

        <section className="report-kpi-grid" aria-label={`${rangeLabel} totals`}>
          <article className="report-kpi-card"><div className="report-kpi-icon sales"><IndianRupee size={20} /></div><span>Sales revenue</span><strong>{money(sales.total_amount)}</strong><small>{Number(sales.transaction_count || 0).toLocaleString('en-IN')} transactions</small></article>
          <article className="report-kpi-card"><div className="report-kpi-icon purchases"><ShoppingBag size={20} /></div><span>Purchase expenditure</span><strong>{money(purchases.total_cost)}</strong><small>{Number(purchases.transaction_count || 0).toLocaleString('en-IN')} transactions</small></article>
          <article className="report-kpi-card"><div className="report-kpi-icon units"><ShoppingCart size={20} /></div><span>Units sold</span><strong>{Number(sales.quantity || 0).toLocaleString('en-IN')}</strong><small>Recorded in this period</small></article>
          <article className="report-kpi-card"><div className="report-kpi-icon products"><Package size={20} /></div><span>Units purchased</span><strong>{Number(purchases.quantity || 0).toLocaleString('en-IN')}</strong><small>Recorded in this period</small></article>
        </section>

        <section className="panel report-grouping-panel">
          <div><h2>Transaction trends</h2><p>Compare recorded amounts by day, week, or month.</p></div>
          <div className="report-grouping-options" role="group" aria-label="Chart grouping">{[['daily', 'Daily'], ['weekly', 'Weekly'], ['monthly', 'Monthly']].map(([value, label]) => <button key={value} className={grouping === value ? 'selected' : ''} aria-pressed={grouping === value} onClick={() => setGrouping(value)}>{label}</button>)}</div>
        </section>

        <div className="report-chart-grid">
          <TrendChart title={`${grouping[0].toUpperCase()}${grouping.slice(1)} sales trend`} data={periodData} mode="sales" onSelect={onChartSelect} />
          <TrendChart title={`${grouping[0].toUpperCase()}${grouping.slice(1)} purchase trend`} data={periodData} mode="purchases" onSelect={onChartSelect} />
        </div>
        <TrendChart title={`${grouping[0].toUpperCase()}${grouping.slice(1)} sales vs. purchases`} data={periodData} mode="comparison" onSelect={onChartSelect} />

        <section className="panel product-analytics-panel">
          <div className="reports-panel-heading"><div><h2>Product analytics</h2><p>Rankings use sales quantities and purchase frequency from the selected period.</p></div><span>{productRows.length} products</span></div>
          <div className="product-ranking-grid">
            <div><h3>Top-selling products</h3><div className="table-wrapper"><table><thead><tr><th>PRODUCT</th><th>UNITS SOLD</th><th>SALES VALUE</th></tr></thead><tbody>{reportData.top_selling_products?.length ? reportData.top_selling_products.map((product, index) => <tr key={product.product_id}><td><span className="rank-number">{index + 1}</span><span className="report-product-name"><ProductImage className="catalog-thumb" url={productImages[product.product_id]} /><strong>{product.product_name}</strong></span></td><td>{product.quantity_sold}</td><td>{money(product.sales_amount)}</td></tr>) : <tr><td colSpan="3" className="empty-state">No sales recorded for this period.</td></tr>}</tbody></table></div></div>
            <div><h3>Frequently purchased products</h3><div className="table-wrapper"><table><thead><tr><th>PRODUCT</th><th>ORDERS</th><th>UNITS</th></tr></thead><tbody>{reportData.frequently_purchased_products?.length ? reportData.frequently_purchased_products.map((product, index) => <tr key={product.product_id}><td><span className="rank-number purchase-rank">{index + 1}</span><span className="report-product-name"><ProductImage className="catalog-thumb" url={productImages[product.product_id]} /><strong>{product.product_name}</strong></span></td><td>{product.purchase_transactions}</td><td>{product.quantity_purchased}</td></tr>) : <tr><td colSpan="3" className="empty-state">No purchases recorded for this period.</td></tr>}</tbody></table></div></div>
          </div>
          <div className="table-wrapper product-quantity-table"><table><thead><tr><th>PRODUCT</th><th>QUANTITY SOLD</th><th>QUANTITY PURCHASED</th></tr></thead><tbody>{productRows.map(product => <tr key={product.product_id}><td><span className="report-product-name"><ProductImage className="catalog-thumb" url={productImages[product.product_id]} /><strong>{product.product_name}</strong></span></td><td>{product.quantity_sold}</td><td>{product.quantity_purchased}</td></tr>)}{productRows.length === 0 && <tr><td colSpan="3" className="empty-state">No product activity is available.</td></tr>}</tbody></table></div>
        </section>

        <section className="panel reports-panel">
          <div className="reports-panel-heading"><div><h2>Current inventory snapshot</h2><p>These figures describe current stock, independent of the selected transaction period.</p></div></div>
          <div className="reports-summary-row">
            <div><p>Total stock units</p><h3>{Number(stock.total_stock_units || 0).toLocaleString('en-IN')}</h3><span>Units currently available</span></div>
            <div><p>Stock cost value</p><h3>{money(stock.stock_cost_value)}</h3><span>Uses each product’s current average purchase cost</span></div>
            <div><p>Stock retail value</p><h3>{money(stock.stock_retail_value)}</h3><span>Potential selling value</span></div>
          </div>
        </section>
        <section className="panel reports-panel">
          <div className="reports-panel-heading"><div><h2>Low stock products</h2><p>Current availability based on each product’s threshold.</p></div><span>{lowStock.product_count || 0} items</span></div>
          <div className="table-wrapper"><table><thead><tr><th>PRODUCT</th><th>STOCK QUANTITY</th></tr></thead><tbody>{(lowStock.products || []).map(product => <tr key={product.product_id}><td><span className="report-product-name"><ProductImage className="catalog-thumb" url={productImages[product.product_id]} /><strong>{product.product_name}</strong></span></td><td>{product.stock_quantity}</td></tr>)}{!lowStock.products?.length && <tr><td colSpan="2" className="empty-state">No low-stock products right now.</td></tr>}</tbody></table></div>
        </section>
        <p className="reports-note">Sales revenue and purchase expenditure are shown separately. Sales less purchases is not net profit.</p>
      </>}
    </div>
  )
}

export default Reports
