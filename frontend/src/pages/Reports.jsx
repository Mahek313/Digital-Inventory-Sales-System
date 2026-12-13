
import { useEffect, useState } from 'react'
import {
  TrendingUp,
  Package,
  ShoppingCart,
  AlertTriangle
} from 'lucide-react'
import { apiRequest } from '../api'

function Reports() {
  const [reportData, setReportData] = useState(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const loadReports = async () => {
    try {
      setLoading(true)
      setError('')
      const data = await apiRequest('/reports')
      setReportData(data)
    } catch (err) {
      setError(err.message || 'Unable to load reports')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadReports() }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const formatCurrency = value =>
    `₹${Number(value || 0).toLocaleString('en-IN')}`

  if (loading) {
    return (
      <div className="reports-page">
        <div className="reports-heading">
          <div>
            <h1>Reports & Analytics</h1>
            <p>Loading your business reports...</p>
          </div>
        </div>
      </div>
    )
  }

  if (error || !reportData) {
    return (
      <div className="reports-page">
        <div className="reports-heading">
          <div>
            <h1>Reports & Analytics</h1>
            <p>{error || 'Report data is unavailable.'}</p>
          </div>
          <button className="primary-button" onClick={loadReports}>
            Retry
          </button>
        </div>
      </div>
    )
  }

  const sales = reportData.sales_summary
  const purchases = reportData.purchase_summary
  const stock = reportData.stock_summary
  const lowStock = reportData.low_stock_summary

  const difference =
    Number(sales.total_amount || 0) -
    Number(purchases.total_cost || 0)

  const reports = [
    {
      title: 'Total Sales',
      value: formatCurrency(sales.total_amount),
      description: `${sales.transaction_count} recorded sales`,
      icon: TrendingUp,
      color: 'purple',
    },
    {
      title: 'Total Purchases',
      value: formatCurrency(purchases.total_cost),
      description: `${purchases.transaction_count} recorded purchases`,
      icon: ShoppingCart,
      color: 'blue',
    },
    {
      title: 'Total Products',
      value: Number(stock.product_count || 0).toLocaleString('en-IN'),
      description: 'Products in inventory',
      icon: Package,
      color: 'green',
    },
    {
      title: 'Low Stock Items',
      value: Number(lowStock.product_count || 0).toLocaleString('en-IN'),
      description: 'Products needing restocking',
      icon: AlertTriangle,
      color: 'orange',
    },
  ]

  const salesProducts = reportData.product_sales_summary || []
  const purchaseProducts = reportData.product_purchase_summary || []

  const productSummaries = new Map()

  salesProducts.forEach(product => {
    productSummaries.set(product.product_id, {
      id: product.product_id,
      name: product.product_name,
      quantitySold: product.quantity_sold,
      salesAmount: product.sales_amount,
      quantityPurchased: 0,
      purchaseAmount: 0
    })
  })

  purchaseProducts.forEach(product => {
    const existing = productSummaries.get(product.product_id) || {
      id: product.product_id,
      name: product.product_name,
      quantitySold: 0,
      salesAmount: 0,
      quantityPurchased: 0,
      purchaseAmount: 0
    }

    existing.quantityPurchased = product.quantity_purchased
    existing.purchaseAmount = product.purchase_amount
    productSummaries.set(product.product_id, existing)
  })

  const productRows = Array.from(productSummaries.values())

  return (
    <div className="reports-page">
      <div className="reports-heading">
        <div>
          <h1>Reports & Analytics</h1>
          <p>Overview of your inventory and business performance.</p>
        </div>
      </div>

      <div className="reports-grid">
        {reports.map(report => {
          const Icon = report.icon

          return (
            <div className="report-card" key={report.title}>
              <div className={`report-icon ${report.color}`}>
                <Icon size={22} />
              </div>
              <div>
                <p>{report.title}</p>
                <h2>{report.value}</h2>
                <span>{report.description}</span>
              </div>
            </div>
          )
        })}
      </div>

      <section className="panel reports-panel">
        <div className="reports-panel-heading">
          <h2>Business Summary</h2>
          <span>Live database data</span>
        </div>

        <div className="reports-summary-row">
          <div>
            <p>Sales Performance</p>
            <h3>{formatCurrency(sales.total_amount)}</h3>
            <span>Total recorded sales value</span>
          </div>

          <div>
            <p>Purchase Expenditure</p>
            <h3>{formatCurrency(purchases.total_cost)}</h3>
            <span>Total recorded purchase cost</span>
          </div>

          <div>
            <p>Estimated Difference</p>
            <h3>{formatCurrency(difference)}</h3>
            <span>Sales minus purchases, not net profit</span>
          </div>
        </div>
      </section>

      <section className="panel reports-panel">
        <div className="reports-panel-heading">
          <h2>Product Performance</h2>
          <span>{productRows.length} Products</span>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>QUANTITY SOLD</th>
                <th>SALES VALUE</th>
                <th>QUANTITY PURCHASED</th>
                <th>PURCHASE VALUE</th>
              </tr>
            </thead>
            <tbody>
              {productRows.map(product => (
                <tr key={product.id}>
                  <td><strong>{product.name}</strong></td>
                  <td>{product.quantitySold}</td>
                  <td>{formatCurrency(product.salesAmount)}</td>
                  <td>{product.quantityPurchased}</td>
                  <td>{formatCurrency(product.purchaseAmount)}</td>
                </tr>
              ))}

              {productRows.length === 0 && (
                <tr>
                  <td colSpan="5" className="empty-state">
                    No product transactions available.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="panel reports-panel">
        <div className="reports-panel-heading">
          <h2>Stock Valuation</h2>
          <span>Current inventory</span>
        </div>

        <div className="reports-summary-row">
          <div>
            <p>Total Stock Units</p>
            <h3>{Number(stock.total_stock_units || 0).toLocaleString('en-IN')}</h3>
            <span>Units currently available</span>
          </div>

          <div>
            <p>Stock Cost Value</p>
            <h3>{formatCurrency(stock.stock_cost_value)}</h3>
            <span>Based on recorded purchase costs</span>
          </div>

          <div>
            <p>Stock Retail Value</p>
            <h3>{formatCurrency(stock.stock_retail_value)}</h3>
            <span>Potential selling value</span>
          </div>
        </div>
      </section>

      <section className="panel reports-panel">
        <div className="reports-panel-heading">
          <h2>Low Stock Products</h2>
          <span>{lowStock.product_count || 0} Items</span>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>STOCK QUANTITY</th>
              </tr>
            </thead>
            <tbody>
              {(lowStock.products || []).map((product, index) => (
                <tr key={product.product_id || index}>
                  <td><strong>{product.product_name}</strong></td>
                  <td>{product.stock_quantity}</td>
                </tr>
              ))}

              {(!lowStock.products || lowStock.products.length === 0) && (
                <tr>
                  <td colSpan="2" className="empty-state">
                    No low-stock products. Your stock levels look good!
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <p className="reports-note">
        Sales reports cover all recorded sales. Date filtering, when used,
        applies to purchases only.
      </p>
    </div>
  )
}

export default Reports
