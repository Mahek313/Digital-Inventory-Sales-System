import { BarChart3, TrendingUp, Package, ShoppingCart } from 'lucide-react'

function Reports() {
  const reports = [
    {
      title: 'Total Sales',
      value: '₹1,25,000',
      description: 'Total sales value',
      icon: TrendingUp,
      color: 'purple',
    },
    {
      title: 'Total Purchases',
      value: '₹75,000',
      description: 'Total purchase value',
      icon: ShoppingCart,
      color: 'blue',
    },
    {
      title: 'Total Products',
      value: '120',
      description: 'Products in inventory',
      icon: Package,
      color: 'green',
    },
    {
      title: 'Low Stock Items',
      value: '8',
      description: 'Products need restocking',
      icon: BarChart3,
      color: 'orange',
    },
  ]

  return (
    <div className="reports-page">
      <div className="reports-heading">
        <div>
          <h1>Reports & Analytics</h1>
          <p>Overview of your inventory and business performance.</p>
        </div>
      </div>

      <div className="reports-grid">
        {reports.map((report) => {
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
          <span>Demo data</span>
        </div>

        <div className="reports-summary-row">
          <div>
            <p>Sales Performance</p>
            <h3>₹1,25,000</h3>
            <span>Total recorded sales value</span>
          </div>
          <div>
            <p>Purchase Expenditure</p>
            <h3>₹75,000</h3>
            <span>Total recorded purchase cost</span>
          </div>
          <div>
            <p>Estimated Difference</p>
            <h3>₹50,000</h3>
            <span>Sales minus purchases, not net profit</span>
          </div>
        </div>
      </section>
    </div>
  )
}

export default Reports
