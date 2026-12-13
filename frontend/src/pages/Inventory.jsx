
import { useState, useEffect } from 'react'
import { apiRequest } from '../api'
import {
  Search, Plus, Package, Pencil, Trash2, X,
  Filter
} from 'lucide-react'

function Inventory() {
  const [products, setProducts] = useState([])
  const [categoryList, setCategoryList] = useState([])
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState('All')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)

  const [form, setForm] = useState({
    name: '',
    category: '',
    stock: '',
    purchaseCost: '',
    price: '',
    threshold: 5
  })

  const loadInventory = async () => {
    try {
      const [productData, categoryData] = await Promise.all([
        apiRequest('/products'),
        apiRequest('/categories')
      ])

      setCategoryList(categoryData)

      setProducts(productData.map(product => ({
        id: product.product_id,
        name: product.product_name,
        category:
          categoryData.find(c => c.category_id === product.category_id)?.category_name
          || 'Unassigned',
        categoryId: product.category_id,
        stock: product.stock_quantity,
        purchaseCost: Number(product.purchase_price),
        price: Number(product.selling_price),
        threshold: product.threshold
      })))
    } catch (error) {
      alert(error.message)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadInventory() }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const categories = [
    'All',
    ...new Set(products.map(p => p.category))
  ]

  const filtered = products.filter(p =>
    (p.name.toLowerCase().includes(search.toLowerCase()) ||
      String(p.id).toLowerCase().includes(search.toLowerCase())) &&
    (category === 'All' || p.category === category)
  )

  const openAddForm = () => {
    setEditingId(null)
    setForm({
      name: '',
      category: categoryList.length > 0
        ? String(categoryList[0].category_id)
        : '',
      stock: '',
      purchaseCost: '',
      price: '',
      threshold: 5
    })
    setShowForm(true)
  }

  const openEditForm = product => {
    setEditingId(product.id)
    setForm({
      name: product.name,
      category: product.categoryId ? String(product.categoryId) : '',
      stock: String(product.stock),
      purchaseCost: String(product.purchaseCost),
      price: String(product.price),
      threshold: String(product.threshold)
    })
    setShowForm(true)
  }

  const saveProduct = async e => {
    e.preventDefault()

    const stock = Number(form.stock)
    const purchaseCost = Number(form.purchaseCost)
    const price = Number(form.price)
    const threshold = Number(form.threshold)

    if (
      !form.name.trim() ||
      form.stock === '' ||
      form.purchaseCost === '' ||
      form.price === '' ||
      !Number.isInteger(stock) ||
      stock < 0 ||
      !Number.isFinite(purchaseCost) ||
      purchaseCost < 0 ||
      (stock > 0 && purchaseCost === 0) ||
      !Number.isFinite(price) ||
      price <= 0 ||
      !Number.isInteger(threshold) ||
      threshold < 0
    ) {
      alert('Enter valid product details. Purchase cost must be greater than zero when stock is available.')
      return
    }

    if (!form.category) {
      alert('Please create a category before adding a product.')
      return
    }

    const productData = {
      product_name: form.name.trim(),
      category_id: Number(form.category),
      purchase_price: purchaseCost,
      selling_price: price,
      stock_quantity: stock,
      threshold,
      supplier_id: 0,
      reorder_quantity: 10
    }

    try {
      if (editingId !== null) {
        await apiRequest(`/products/${editingId}`, {
          method: 'PUT',
          body: productData
        })
      } else {
        await apiRequest('/products', {
          method: 'POST',
          body: productData
        })
      }

      await loadInventory()
      setShowForm(false)
      setEditingId(null)
    } catch (error) {
      alert(error.message)
    }
  }

  const deleteProduct = async id => {
    if (window.confirm('Are you sure you want to delete this product?')) {
      try {
        await apiRequest(`/products/${id}`, {
          method: 'DELETE'
        })

        setProducts(current =>
          current.filter(product => product.id !== id)
        )
      } catch (error) {
        alert(error.message)
      }
    }
  }

  const getStatus = product => {
    if (product.stock === 0) return ['Out of Stock', 'out']
    if (product.stock <= product.threshold) return ['Low Stock', 'low']
    return ['In Stock', 'good']
  }

  const lowStock = products.filter(
    p => p.stock <= p.threshold
  ).length

  return (
    <div className="inventory-page">
      <div className="inventory-heading">
        <div>
          <h1>Inventory Management</h1>
          <p>Manage, track and organize all your products.</p>
        </div>
        <button className="primary-button" onClick={openAddForm}>
          <Plus size={17} /> Add Product
        </button>
      </div>

      <div className="inventory-summary">
        <div className="inventory-summary-card">
          <span>Total Products</span>
          <strong>{products.length}</strong>
        </div>
        <div className="inventory-summary-card">
          <span>In Stock</span>
          <strong>
            {products.filter(p => p.stock > p.threshold).length}
          </strong>
        </div>
        <div className="inventory-summary-card">
          <span>Low / Out of Stock</span>
          <strong className="inventory-warning-number">
            {lowStock}
          </strong>
        </div>
        <div className="inventory-summary-card">
          <span>Total Units</span>
          <strong>
            {products.reduce((sum, p) => sum + p.stock, 0)}
          </strong>
        </div>
      </div>

      <section className="panel inventory-list-panel">
        <div className="inventory-toolbar">
          <div>
            <h3>All Products</h3>
            <p>{filtered.length} products found</p>
          </div>

          <div className="inventory-controls">
            <div className="inventory-search">
              <Search size={17} />
              <input
                placeholder="Search by product or ID..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>

            <div className="inventory-filter">
              <Filter size={16} />
              <select
                value={category}
                onChange={e => setCategory(e.target.value)}
              >
                {categories.map(item => (
                  <option key={item}>{item}</option>
                ))}
              </select>
            </div>
          </div>
        </div>

        <div className="table-wrapper">
          <table className="inventory-table">
            <thead>
              <tr>
                <th>PRODUCT</th>
                <th>PRODUCT ID</th>
                <th>CATEGORY</th>
                <th>STOCK</th>
                <th>SELLING PRICE</th>
                <th>STATUS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>

            <tbody>
              {filtered.map(product => {
                const [status, statusClass] = getStatus(product)

                return (
                  <tr key={product.id}>
                    <td>
                      <div className="product-name">
                        <div className="product-icon">
                          <Package size={18} />
                        </div>
                        <strong>{product.name}</strong>
                      </div>
                    </td>

                    <td>{product.id}</td>
                    <td>{product.category}</td>
                    <td>
                      <strong>{product.stock}</strong> units
                    </td>
                    <td>
                      <strong>
                        ₹{product.price.toLocaleString('en-IN')}
                      </strong>
                    </td>
                    <td>
                      <span className={`inventory-status ${statusClass}`}>
                        {status}
                      </span>
                    </td>
                    <td>
                      <div className="inventory-actions">
                        <button
                          title="Edit product"
                          onClick={() => openEditForm(product)}
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          title="Delete product"
                          onClick={() => deleteProduct(product.id)}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })}

              {filtered.length === 0 && (
                <tr>
                  <td colSpan="7" className="empty-state">
                    No products found.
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
            onSubmit={saveProduct}
            onClick={e => e.stopPropagation()}
          >
            <div className="inventory-modal-heading">
              <div>
                <h2>
                  {editingId !== null ? 'Edit Product' : 'Add New Product'}
                </h2>
                <p>Enter the product details below.</p>
              </div>

              <button
                type="button"
                className="modal-close"
                onClick={() => setShowForm(false)}
              >
                <X size={20} />
              </button>
            </div>

            <label>
              Product Name
              <input
                required
                value={form.name}
                onChange={e =>
                  setForm({ ...form, name: e.target.value })
                }
                placeholder="Enter product name"
              />
            </label>

            <label>
              Category
              <select
                required
                value={form.category}
                onChange={e =>
                  setForm({ ...form, category: e.target.value })
                }
              >
                <option value="">Select category</option>
                {categoryList.map(item => (
                  <option
                    key={item.category_id}
                    value={String(item.category_id)}
                  >
                    {item.category_name}
                  </option>
                ))}
              </select>
            </label>

            <div className="inventory-form-row">
              <label>
                Stock Quantity
                <input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={form.stock}
                  onChange={e =>
                    setForm({ ...form, stock: e.target.value })
                  }
                  placeholder="0"
                />
              </label>

              <label>
                Purchase Cost per Unit (₹)
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.purchaseCost}
                  onChange={e =>
                    setForm({ ...form, purchaseCost: e.target.value })
                  }
                  placeholder="Enter cost per unit"
                />
              </label>
            </div>

            <div className="inventory-form-row">
              <label>
                Selling Price (₹)
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  value={form.price}
                  onChange={e =>
                    setForm({ ...form, price: e.target.value })
                  }
                  placeholder="0.00"
                />
              </label>

              <label>
                Low Stock Threshold
                <input
                  required
                  type="number"
                  min="0"
                  step="1"
                  value={form.threshold}
                  onChange={e =>
                    setForm({ ...form, threshold: e.target.value })
                  }
                />
              </label>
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
                {editingId !== null ? 'Save Changes' : 'Add Product'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Inventory
