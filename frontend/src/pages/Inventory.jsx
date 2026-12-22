
import { useState, useEffect, useCallback } from 'react'
import { apiRequest } from '../api'
import ProductImage from '../components/ProductImage'
import { validImageUrl } from '../imageUrl'
import {
  Search, Plus, Pencil, Trash2, X,
  Filter
} from 'lucide-react'

function Inventory({ initialStockFilter = 'All stock', initialCategory = 'All', initialSearch = '', initialOpenForm = false }) {
  const [products, setProducts] = useState([])
  const [categoryList, setCategoryList] = useState([])
  const [supplierList, setSupplierList] = useState([])
  const [search, setSearch] = useState(initialSearch)
  const [category, setCategory] = useState(initialCategory)
  const [stockFilter, setStockFilter] = useState(initialStockFilter)
  const [sortBy, setSortBy] = useState('name')
  const [supplierFilter, setSupplierFilter] = useState('All')
  const [view, setView] = useState('table')
  const [page, setPage] = useState(1)
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [showForm, setShowForm] = useState(initialOpenForm)
  const [editingId, setEditingId] = useState(null)

  const [form, setForm] = useState({
    name: '',
    category: '',
    stock: '',
    purchaseCost: '',
    price: '',
    imageUrl: '',
    supplierId: '',
    threshold: 5
  })

  const loadInventory = useCallback(async () => {
    try {
      setLoading(true)
      setLoadError('')
      const [productData, categoryData, supplierData] = await Promise.all([
        apiRequest('/products'),
        apiRequest('/categories'),
        apiRequest('/suppliers')
      ])

      setCategoryList(categoryData)
      if (initialOpenForm && categoryData.length) setForm(previous => previous.category ? previous : { ...previous, category: String(categoryData[0].category_id) })
      setSupplierList(supplierData)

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
        imageUrl: product.image_url || '',
        supplierId: product.supplier_id ? String(product.supplier_id) : '',
        supplier: supplierData.find(s => s.supplier_id === product.supplier_id)?.supplier_name || 'Unassigned',
        threshold: product.threshold
      })))
    } catch (error) {
      setLoadError(error.message || 'Could not load inventory.')
    } finally {
      setLoading(false)
    }
  }, [initialOpenForm])

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadInventory() }, 0)
    return () => window.clearTimeout(timer)
  }, [loadInventory])

  function getStatus(product) {
    if (product.stock === 0) return ['Out of Stock', 'out']
    if (product.stock <= product.threshold) return ['Low Stock', 'low']
    return ['In Stock', 'good']
  }

  const categories = [
    'All',
    ...new Set(products.map(p => p.category))
  ]

  const filtered = products.filter(p =>
    (p.name.toLowerCase().includes(search.toLowerCase()) ||
      p.category.toLowerCase().includes(search.toLowerCase()) ||
      p.supplier.toLowerCase().includes(search.toLowerCase()) ||
      String(p.id).toLowerCase().includes(search.toLowerCase())) &&
    (category === 'All' || p.category === category) &&
    (stockFilter === 'All stock' || (stockFilter === 'Low / Out of Stock' ? getStatus(p)[0] !== 'In Stock' : getStatus(p)[0] === stockFilter)) &&
    (supplierFilter === 'All' || p.supplier === supplierFilter)
  )
  const sortedProducts = [...filtered].sort((a, b) => {
    if (sortBy === 'stock-low') return a.stock - b.stock || a.name.localeCompare(b.name)
    if (sortBy === 'stock-high') return b.stock - a.stock || a.name.localeCompare(b.name)
    if (sortBy === 'price-low') return a.price - b.price || a.name.localeCompare(b.name)
    if (sortBy === 'price-high') return b.price - a.price || a.name.localeCompare(b.name)
    return a.name.localeCompare(b.name)
  })
  const pageCount = Math.max(1, Math.ceil(sortedProducts.length / 12))
  const currentPage = Math.min(page, pageCount)
  const visibleProducts = sortedProducts.slice((currentPage - 1) * 12, currentPage * 12)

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
      imageUrl: '',
      supplierId: '',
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
      imageUrl: product.imageUrl || '',
      supplierId: product.supplierId || '',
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
      ...(/^\/assets\/products\//.test(form.imageUrl) && editingId !== null ? {} : { image_url: form.imageUrl.trim() || null }),
      threshold,
      supplier_id: Number(form.supplierId) || 0,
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
            <div className="inventory-filter">
              <Filter size={16} aria-hidden="true" />
              <select aria-label="Filter by stock status" value={stockFilter} onChange={event => setStockFilter(event.target.value)}>
                {['All stock', 'In Stock', 'Low Stock', 'Out of Stock', 'Low / Out of Stock'].map(status => <option key={status}>{status}</option>)}
              </select>
            </div>
            <div className="inventory-filter">
              <Filter size={16} aria-hidden="true" />
              <select aria-label="Filter by supplier" value={supplierFilter} onChange={event => setSupplierFilter(event.target.value)}>
                <option value="All">All suppliers</option>
                {[...new Set(products.map(product => product.supplier))].sort().map(name => <option key={name}>{name}</option>)}
              </select>
            </div>
            <label className="inventory-sort">Sort
              <select aria-label="Sort products" value={sortBy} onChange={event => setSortBy(event.target.value)}>
                <option value="name">Name A–Z</option><option value="stock-low">Lowest stock</option><option value="stock-high">Highest stock</option><option value="price-low">Price: low to high</option><option value="price-high">Price: high to low</option>
              </select>
            </label>
          </div>
        </div>

        <div className="catalog-view-switch" aria-label="Product display">
          {['table', 'grid'].map(mode => <button key={mode} aria-pressed={view === mode} onClick={() => setView(mode)}>{mode === 'table' ? 'Table' : 'Grid'}</button>)}
        </div>
        {view === 'table' && <div className="table-wrapper catalog-table"><table>
          <thead><tr><th>PRODUCT</th><th>CATEGORY</th><th>SUPPLIER</th><th>SELLING PRICE</th><th>UNIT COST</th><th>STOCK</th><th>ACTIONS</th></tr></thead>
          <tbody>{visibleProducts.map(product => {
            const [status, statusClass] = getStatus(product)
            return <tr key={product.id}>
              <td><button className="catalog-product-link" onClick={() => setDetail(product)}><ProductImage className="catalog-thumb" url={product.imageUrl} /><span><strong>{product.name}</strong><small>ID {product.id}</small></span></button></td>
              <td>{product.category}</td><td>{product.supplier}</td><td>₹{product.price.toLocaleString('en-IN')}</td><td>₹{product.purchaseCost.toLocaleString('en-IN')}</td>
              <td><span className={`inventory-status ${statusClass}`}>{product.stock} · {status}</span></td>
              <td><div className="inventory-actions"><button aria-label={`Edit ${product.name}`} onClick={() => openEditForm(product)}><Pencil size={15} /></button><button aria-label={`Delete ${product.name}`} onClick={() => deleteProduct(product.id)}><Trash2 size={15} /></button></div></td>
            </tr>
          })}</tbody>
        </table></div>}
        {view === 'grid' &&
        <div className="inventory-product-grid">
          {visibleProducts.map(product => {
            const [status, statusClass] = getStatus(product)
            return (
              <article className="inventory-product-card" key={product.id}>
                <div className="inventory-product-image-wrap">
                  <ProductImage
                    className="inventory-product-image"
                    url={product.imageUrl}
                    alt={`${product.name} product photo`}
                  />
                  <span className={`inventory-status ${statusClass}`}>{status}</span>
                </div>
                <div className="inventory-product-copy">
                  <div className="inventory-product-title"><div><span>{product.category} · ID {product.id}</span><button className="catalog-name-button" onClick={() => setDetail(product)}>{product.name}</button></div></div>
                  <div className="inventory-product-prices">
                    <div><span>Selling price</span><strong>₹{product.price.toLocaleString('en-IN')}</strong></div>
                    <div><span>Average unit cost</span><strong>₹{product.purchaseCost.toLocaleString('en-IN')}</strong></div>
                  </div>
                  <div className="inventory-product-supplier"><span>Supplier</span><strong>{product.supplier}</strong></div>
                  <div className="inventory-product-footer"><span><strong>{product.stock}</strong> units available</span><div className="inventory-actions">
                    <button title={`Edit ${product.name}`} aria-label={`Edit ${product.name}`} onClick={() => openEditForm(product)}><Pencil size={15} /></button>
                    <button title={`Delete ${product.name}`} aria-label={`Delete ${product.name}`} onClick={() => deleteProduct(product.id)}><Trash2 size={15} /></button>
                  </div></div>
                </div>
              </article>
            )
          })}
          {loading && <p className="inventory-state" role="status">Loading products…</p>}
          {!loading && loadError && <div className="inventory-state inventory-error" role="alert"><span>{loadError}</span><button className="secondary-button" onClick={() => void loadInventory()}>Retry</button></div>}
          {!loading && !loadError && sortedProducts.length === 0 && <p className="empty-state inventory-empty-state">{products.length ? 'No products match these search and filter settings.' : 'No products have been added yet.'}</p>}
        </div>}
        {view === 'table' && !loading && loadError && <div className="module-error" role="alert">{loadError}<button className="secondary-button" onClick={() => void loadInventory()}>Retry</button></div>}
        {view === 'table' && !loading && !loadError && !visibleProducts.length && <p className="empty-state">No matching products.</p>}
        {pageCount > 1 && <div className="catalog-pagination">
          <button className="secondary-button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)}>Previous</button>
          <span>Page {currentPage} of {pageCount}</span>
          <button className="secondary-button" disabled={currentPage === pageCount} onClick={() => setPage(currentPage + 1)}>Next</button>
        </div>}
      </section>

      {detail && <div className="inventory-modal-overlay" onClick={() => setDetail(null)}>
        <section className="inventory-modal catalog-detail" role="dialog" aria-modal="true" aria-label={detail.name} onClick={event => event.stopPropagation()}>
          <button className="modal-close" aria-label="Close product details" onClick={() => setDetail(null)}><X size={20} /></button>
          <ProductImage className="catalog-detail-image" url={detail.imageUrl} alt={detail.name} />
          <h2>{detail.name}</h2>
          <p>{detail.category} · ID {detail.id}</p>
          <div className="sale-product-availability"><span>Supplier</span><strong>{detail.supplier}</strong><span>Stock</span><strong>{detail.stock} units</strong><span>Selling price</span><strong>₹{detail.price.toLocaleString('en-IN')}</strong><span>Unit cost</span><strong>₹{detail.purchaseCost.toLocaleString('en-IN')}</strong></div>
          <button className="primary-button" onClick={() => { setDetail(null); openEditForm(detail) }}>Edit product</button>
        </section>
      </div>}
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

            <label>Supplier <span className="field-hint">Optional · choose an existing supplier record</span>
              <select value={form.supplierId} onChange={event => setForm({ ...form, supplierId: event.target.value })}>
                <option value="">Unassigned</option>
                {supplierList.map(item => <option key={item.supplier_id} value={item.supplier_id}>{item.supplier_name}</option>)}
              </select>
            </label>

            <label>
              Product image URL <span className="field-hint">Optional · use an HTTP or HTTPS image link</span>
              <input
                type="url"
                maxLength={2048}
                value={form.imageUrl}
                onChange={e => setForm({ ...form, imageUrl: e.target.value })}
                placeholder="https://example.com/product.jpg"
              />
              <span className="product-image-preview-label">Image preview</span>
              <ProductImage
                className="inventory-image-preview"
                url={form.imageUrl}
                alt="Product image preview"
              />
              {!form.imageUrl.trim() && <span className="product-image-fallback-note">StockWise placeholder · add an image URL to preview your product photo</span>}
              {form.imageUrl.trim() && validImageUrl(form.imageUrl) && <span className="product-image-fallback-note">If this image cannot load, the StockWise placeholder will appear.</span>}
              {form.imageUrl.trim() && !validImageUrl(form.imageUrl) && <span className="field-error">Enter a complete HTTP or HTTPS URL, or clear the field.</span>}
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
