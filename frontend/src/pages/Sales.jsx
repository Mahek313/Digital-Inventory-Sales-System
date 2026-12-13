
import { useState, useEffect } from 'react'
import { Plus, Search, ShoppingCart, X, IndianRupee, Receipt } from 'lucide-react'
import { apiRequest } from '../api'

function Sales() {
  const [sales, setSales] = useState([])
  const [availableProducts, setAvailableProducts] = useState([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    product: '',
    quantity: 1
  })

  const loadSales = async () => {
    try {
      const data = await apiRequest('/sales')
      setSales(data.map(s => ({
        id: s.sale_id,
        product: s.item_name,
        quantity: Number(s.quantity),
        price: Number(s.price_per_unit),
        total: Number(s.total_amount)
      })))
    } catch (error) {
      alert(error.message)
    }
  }

  const loadProducts = async () => {
    try {
      const data = await apiRequest('/products')
      setAvailableProducts(data.map(p => ({
        id: p.product_id,
        name: p.product_name,
        price: Number(p.selling_price),
        stock: Number(p.stock_quantity)
      })))
    } catch (error) {
      alert(error.message)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => {
      void loadSales()
      void loadProducts()
    }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const selectedProduct = availableProducts.find(
    p => String(p.id) === form.product
  )

  const total = selectedProduct
    ? selectedProduct.price * Number(form.quantity)
    : 0

  const filteredSales = sales.filter(s =>
    String(s.id).toLowerCase().includes(search.toLowerCase()) ||
    s.product.toLowerCase().includes(search.toLowerCase())
  )

  const recordSale = async e => {
    e.preventDefault()

    const quantity = Number(form.quantity)

    if (!selectedProduct ||
        !Number.isInteger(quantity) ||
        quantity <= 0) {
      alert('Please enter valid sale details.')
      return
    }

    if (quantity > selectedProduct.stock) {
      alert(`Only ${selectedProduct.stock} units are available.`)
      return
    }

    try {
      await apiRequest('/sales', {
        method: 'POST',
        body: {
          product_id: selectedProduct.id,
          item_name: selectedProduct.name,
          quantity,
          price_per_unit: selectedProduct.price
        }
      })

      await Promise.all([loadSales(), loadProducts()])

      setShowForm(false)
      setForm({ product: '', quantity: 1 })
      alert('Sale recorded successfully!')
    } catch (error) {
      alert(error.message)
    }
  }

  const revenue = sales.reduce((sum, s) => sum + s.total, 0)
  const unitsSold = sales.reduce((sum, s) => sum + s.quantity, 0)

  return (
    <div className="sales-page">
      <div className="sales-heading">
        <div>
          <h1>Sales Management</h1>
          <p>Record and track your sales transactions.</p>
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
                <th>PRODUCT</th>
                <th>QUANTITY</th>
                <th>UNIT PRICE</th>
                <th>TOTAL</th>
              </tr>
            </thead>
            <tbody>
              {filteredSales.map(sale => (
                <tr key={sale.id}>
                  <td><strong>{sale.id}</strong></td>
                  <td>{sale.product}</td>
                  <td>{sale.quantity}</td>
                  <td>₹{sale.price.toLocaleString('en-IN')}</td>
                  <td><strong>₹{sale.total.toLocaleString('en-IN')}</strong></td>
                </tr>
              ))}
              {filteredSales.length === 0 && (
                <tr>
                  <td colSpan="5" className="empty-state">No sales found.</td>
                </tr>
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
                <p>Enter product and quantity details.</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            <label>Select Product
              <select
                required
                value={form.product}
                onChange={e => setForm({ ...form, product: e.target.value })}
              >
                <option value="">Choose a product</option>
                {availableProducts.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name} — ₹{p.price.toLocaleString('en-IN')} ({p.stock} available)
                  </option>
                ))}
              </select>
            </label>

            <label>Quantity
              <input
                required
                type="number"
                min="1"
                step="1"
                max={selectedProduct?.stock || undefined}
                value={form.quantity}
                onChange={e => setForm({ ...form, quantity: e.target.value })}
              />
            </label>

            <div className="sale-total">
              <span>Total Sale Amount</span>
              <strong>₹{total.toLocaleString('en-IN')}</strong>
            </div>

            <div className="inventory-modal-actions">
              <button type="button" className="cancel-button" onClick={() => setShowForm(false)}>
                Cancel
              </button>
              <button type="submit" className="primary-button">
                Complete Sale
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Sales
