import { useState } from 'react'
import { Plus, Search, ShoppingCart, X, IndianRupee, Receipt } from 'lucide-react'

const initialSales = [
  { id: 'SAL001', customer: 'Rahul Sharma', product: 'Wireless Headphones', quantity: 2, price: 2499, date: '06 Dec 2026', status: 'Completed' },
  { id: 'SAL002', customer: 'Priya Nair', product: 'Mechanical Keyboard', quantity: 1, price: 3299, date: '05 Dec 2026', status: 'Completed' },
  { id: 'SAL003', customer: 'Arjun Kumar', product: 'Office Chair', quantity: 1, price: 5999, date: '04 Dec 2026', status: 'Completed' },
]

const availableProducts = [
  { name: 'Wireless Headphones', price: 2499, stock: 42 },
  { name: 'Mechanical Keyboard', price: 3299, stock: 8 },
  { name: 'Office Chair', price: 5999, stock: 24 },
  { name: 'USB-C Hub', price: 1499, stock: 3 },
  { name: 'Laptop Stand', price: 899, stock: 35 },
]

function Sales() {
  const [sales, setSales] = useState(initialSales)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    customer: '', product: '', quantity: 1
  })

  const selectedProduct = availableProducts.find(p => p.name === form.product)
  const total = selectedProduct ? selectedProduct.price * Number(form.quantity) : 0

  const filteredSales = sales.filter(s =>
    s.customer.toLowerCase().includes(search.toLowerCase()) ||
    s.id.toLowerCase().includes(search.toLowerCase()) ||
    s.product.toLowerCase().includes(search.toLowerCase())
  )

  const recordSale = e => {
    e.preventDefault()
    const quantity = Number(form.quantity)

    if (!form.customer.trim() || !selectedProduct ||
        !Number.isInteger(quantity) || quantity <= 0) {
      alert('Please enter valid sale details.')
      return
    }

    if (quantity > selectedProduct.stock) {
      alert(`Only ${selectedProduct.stock} units are available in the sample inventory.`)
      return
    }

    const newSale = {
      id: `SAL${String(Date.now()).slice(-6)}`,
      customer: form.customer.trim(),
      product: selectedProduct.name,
      quantity,
      price: selectedProduct.price,
      date: new Date().toLocaleDateString('en-IN', {
        day: '2-digit', month: 'short', year: 'numeric'
      }),
      status: 'Completed'
    }

    setSales(current => [newSale, ...current])
    setShowForm(false)
    setForm({ customer: '', product: '', quantity: 1 })
  }

  const revenue = sales.reduce((sum, s) => sum + s.price * s.quantity, 0)
  const unitsSold = sales.reduce((sum, s) => sum + s.quantity, 0)

  return (
    <div className="sales-page">
      <div className="sales-heading">
        <div>
          <h1>Sales Management</h1>
          <p>Track customer orders and manage your sales transactions.</p>
        </div>
        <button className="primary-button" onClick={() => setShowForm(true)}>
          <Plus size={17} /> Record Sale
        </button>
      </div>

      <div className="sales-summary">
        <div className="sales-summary-card">
          <div className="sales-summary-icon purple"><Receipt size={21} /></div>
          <span>Total Transactions</span>
          <strong>{sales.length}</strong>
        </div>
        <div className="sales-summary-card">
          <div className="sales-summary-icon green"><IndianRupee size={21} /></div>
          <span>Total Revenue</span>
          <strong>₹{revenue.toLocaleString('en-IN')}</strong>
        </div>
        <div className="sales-summary-card">
          <div className="sales-summary-icon blue"><ShoppingCart size={21} /></div>
          <span>Units Sold</span>
          <strong>{unitsSold}</strong>
        </div>
      </div>

      <section className="panel sales-list-panel">
        <div className="sales-toolbar">
          <div>
            <h3>Sales History</h3>
            <p>{filteredSales.length} transactions found</p>
          </div>
          <div className="sales-search">
            <Search size={17} />
            <input
              placeholder="Search sales..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>SALE ID</th>
                <th>CUSTOMER</th>
                <th>PRODUCT</th>
                <th>QUANTITY</th>
                <th>UNIT PRICE</th>
                <th>TOTAL</th>
                <th>DATE</th>
                <th>STATUS</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map(sale => (
                <tr key={sale.id}>
                  <td><strong>{sale.id}</strong></td>
                  <td>{sale.customer}</td>
                  <td>{sale.product}</td>
                  <td>{sale.quantity}</td>
                  <td>₹{sale.price.toLocaleString('en-IN')}</td>
                  <td><strong>₹{(sale.price * sale.quantity).toLocaleString('en-IN')}</strong></td>
                  <td>{sale.date}</td>
                  <td><span className="status completed">{sale.status}</span></td>
                </tr>
              ))}
              {filteredSales.length === 0 && (
                <tr><td colSpan="8" className="empty-state">No sales found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="inventory-modal-overlay" onClick={() => setShowForm(false)}>
          <form className="inventory-modal" onSubmit={recordSale} onClick={e => e.stopPropagation()}>
            <div className="inventory-modal-heading">
              <div>
                <h2>Record New Sale</h2>
                <p>Enter customer and product details.</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowForm(false)}><X size={20} /></button>
            </div>

            <label>Customer Name
              <input required value={form.customer}
                onChange={e => setForm({ ...form, customer: e.target.value })}
                placeholder="Enter customer name" />
            </label>

            <label>Select Product
              <select required value={form.product}
                onChange={e => setForm({ ...form, product: e.target.value })}>
                <option value="">Choose a product</option>
                {availableProducts.map(p => (
                  <option key={p.name} value={p.name}>
                    {p.name} — ₹{p.price.toLocaleString('en-IN')} ({p.stock} available)
                  </option>
                ))}
              </select>
            </label>

            <label>Quantity
              <input required type="number" min="1" step="1"
                max={selectedProduct?.stock || undefined}
                value={form.quantity}
                onChange={e => setForm({ ...form, quantity: e.target.value })} />
            </label>

            <div className="sale-total">
              <span>Total Sale Amount</span>
              <strong>₹{total.toLocaleString('en-IN')}</strong>
            </div>

            <div className="inventory-modal-actions">
              <button type="button" className="cancel-button" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="primary-button">Complete Sale</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Sales
