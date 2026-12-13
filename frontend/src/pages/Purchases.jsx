
import { useState, useEffect } from 'react'
import { Plus, Search, ShoppingBag, IndianRupee, Package, X } from 'lucide-react'
import { apiRequest } from '../api'

function Purchases() {
  const [purchases, setPurchases] = useState([])
  const [products, setProducts] = useState([])
  const [suppliers, setSuppliers] = useState([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({
    supplier: '',
    product: '',
    quantity: 1,
    price: ''
  })

  const loadData = async () => {
    try {
      const [purchaseData, productData, supplierData] = await Promise.all([
        apiRequest('/purchases'),
        apiRequest('/products'),
        apiRequest('/suppliers')
      ])

      setProducts(productData.map(p => ({
        id: p.product_id,
        name: p.product_name,
        price: Number(p.purchase_price),
        stock: Number(p.stock_quantity)
      })))

      setSuppliers(supplierData.map(s => ({
        id: s.supplier_id,
        name: s.supplier_name
      })))

      setPurchases(purchaseData.map(p => {
        const product = productData.find(
          item => item.product_id === p.product_id
        )

        const supplier = supplierData.find(
          item => item.supplier_id === p.supplier_id
        )

        return {
          id: p.purchase_id,
          supplier: supplier?.supplier_name || 'N/A',
          product: product?.product_name || 'N/A',
          quantity: Number(p.quantity),
          price: Number(p.purchase_price),
          total: Number(p.total_cost)
        }
      }))
    } catch (error) {
      alert(error.message)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadData() }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const total = Number(form.quantity) * Number(form.price || 0)

  const filtered = purchases.filter(p =>
    String(p.id).toLowerCase().includes(search.toLowerCase()) ||
    p.supplier.toLowerCase().includes(search.toLowerCase()) ||
    p.product.toLowerCase().includes(search.toLowerCase())
  )

  const recordPurchase = async e => {
    e.preventDefault()

    const quantity = Number(form.quantity)
    const price = Number(form.price)

    const selectedProduct = products.find(
      p => String(p.id) === form.product
    )

    if (
      !form.supplier ||
      !selectedProduct ||
      !Number.isInteger(quantity) ||
      quantity <= 0 ||
      !Number.isFinite(price) ||
      price <= 0
    ) {
      alert('Please enter valid purchase details.')
      return
    }

    try {
      await apiRequest('/purchases', {
        method: 'POST',
        body: {
          product_id: selectedProduct.id,
          supplier_id: Number(form.supplier),
          quantity,
          purchase_price: price
        }
      })

      await loadData()

      setShowForm(false)
      setForm({
        supplier: '',
        product: '',
        quantity: 1,
        price: ''
      })

      alert('Purchase recorded successfully!')
    } catch (error) {
      alert(error.message)
    }
  }

  const totalCost = purchases.reduce((sum, p) => sum + p.total, 0)
  const unitsPurchased = purchases.reduce((sum, p) => sum + p.quantity, 0)

  return (
    <div className="purchases-page">
      <div className="purchases-heading">
        <div>
          <h1>Purchase Management</h1>
          <p>Track stock purchases and manage supplier transactions.</p>
        </div>
        <button className="primary-button" onClick={() => setShowForm(true)}>
          <Plus size={17} /> Record Purchase
        </button>
      </div>

      <div className="purchases-summary">
        <div className="purchases-summary-card">
          <div className="purchase-icon purple"><ShoppingBag size={21} /></div>
          <span>Total Purchases</span>
          <strong>{purchases.length}</strong>
        </div>

        <div className="purchases-summary-card">
          <div className="purchase-icon green"><IndianRupee size={21} /></div>
          <span>Total Purchase Cost</span>
          <strong>₹{totalCost.toLocaleString('en-IN')}</strong>
        </div>

        <div className="purchases-summary-card">
          <div className="purchase-icon blue"><Package size={21} /></div>
          <span>Units Purchased</span>
          <strong>{unitsPurchased}</strong>
        </div>
      </div>

      <section className="panel purchases-list-panel">
        <div className="purchases-toolbar">
          <div>
            <h3>Purchase History</h3>
            <p>{filtered.length} records found</p>
          </div>

          <div className="purchases-search">
            <Search size={17} />
            <input
              placeholder="Search purchases..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>PURCHASE ID</th>
                <th>SUPPLIER</th>
                <th>PRODUCT</th>
                <th>QUANTITY</th>
                <th>UNIT COST</th>
                <th>TOTAL COST</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map(p => (
                <tr key={p.id}>
                  <td><strong>{p.id}</strong></td>
                  <td>{p.supplier}</td>
                  <td>{p.product}</td>
                  <td>{p.quantity}</td>
                  <td>₹{p.price.toLocaleString('en-IN')}</td>
                  <td>
                    <strong>₹{p.total.toLocaleString('en-IN')}</strong>
                  </td>
                </tr>
              ))}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan="6" className="empty-state">
                    No purchases found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div
          className="inventory-modal-overlay"
          onClick={() => setShowForm(false)}
        >
          <form
            className="inventory-modal"
            onSubmit={recordPurchase}
            onClick={e => e.stopPropagation()}
          >
            <div className="inventory-modal-heading">
              <div>
                <h2>Record New Purchase</h2>
                <p>Enter supplier and product details.</p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={() => setShowForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <label>Select Supplier
              <select
                required
                value={form.supplier}
                onChange={e =>
                  setForm({ ...form, supplier: e.target.value })
                }
              >
                <option value="">Choose a supplier</option>
                {suppliers.map(s => (
                  <option key={s.id} value={s.id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </label>

            <label>Select Product
              <select
                required
                value={form.product}
                onChange={e => {
                  const product = products.find(
                    p => String(p.id) === e.target.value
                  )

                  setForm({
                    ...form,
                    product: e.target.value,
                    price: product && product.price > 0
                      ? String(product.price)
                      : ''
                  })
                }}
              >
                <option value="">Choose a product</option>
                {products.map(p => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </label>

            <div className="form-row">
              <label>Quantity
                <input
                  required
                  type="number"
                  min="1"
                  step="1"
                  value={form.quantity}
                  onChange={e =>
                    setForm({ ...form, quantity: e.target.value })
                  }
                />
              </label>

              <label>Purchase Price (₹)
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.price}
                  onChange={e =>
                    setForm({ ...form, price: e.target.value })
                  }
                />
              </label>
            </div>

            <div className="purchase-total">
              <span>Total Purchase Cost</span>
              <strong>₹{total.toLocaleString('en-IN')}</strong>
            </div>

            <div className="inventory-modal-actions">
              <button
                type="button"
                className="cancel-button"
                onClick={() => setShowForm(false)}
              >
                Cancel
              </button>

              <button type="submit" className="primary-button">
                Save Purchase
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Purchases
