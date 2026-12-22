
import { useMemo, useState, useEffect } from 'react'
import { apiRequest } from '../api'
import ProductImage from '../components/ProductImage'
import { Plus, Search, Truck, Pencil, Trash2, X, Users } from 'lucide-react'

const emptyForm = { name: '', phone: '', email: '', address: '' }

function Suppliers() {
  const [suppliers, setSuppliers] = useState([])
  const [detail, setDetail] = useState(null)
  const [loading, setLoading] = useState(true)
  const [loadError, setLoadError] = useState('')
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

  const loadSuppliers = async () => {
    try {
      setLoading(true)
      setLoadError('')
      const [data, products, purchases] = await Promise.all([apiRequest('/suppliers'), apiRequest('/products'), apiRequest('/purchases')])

      setSuppliers(data.map(supplier => ({
        id: supplier.supplier_id,
        name: supplier.supplier_name,
        phone: supplier.phone || '',
        email: supplier.email || '',
        address: supplier.address || '',
        productCount: products.filter(product => product.supplier_id === supplier.supplier_id).length,
        products: products.filter(product => product.supplier_id === supplier.supplier_id),
        purchases: purchases.filter(purchase => purchase.supplier_id === supplier.supplier_id)
      })))
    } catch (error) {
      setLoadError(error.message || 'Could not load suppliers.')
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadSuppliers() }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const filteredSuppliers = useMemo(() => suppliers.filter(supplier =>
    `${supplier.name} ${supplier.phone} ${supplier.email} ${supplier.address}`
      .toLowerCase().includes(search.toLowerCase())
  ), [suppliers, search])

  const openAddForm = () => {
    setEditingId(null)
    setForm(emptyForm)
    setShowForm(true)
  }

  const openEditForm = supplier => {
    setEditingId(supplier.id)
    setForm({
      name: supplier.name,
      phone: supplier.phone,
      email: supplier.email,
      address: supplier.address
    })
    setShowForm(true)
  }

  const saveSupplier = async event => {
    event.preventDefault()

    if (!form.name.trim() || !form.phone.trim()) {
      alert('Supplier name and phone are required.')
      return
    }

    if (!/^[0-9+\-\s]{7,15}$/.test(form.phone.trim())) {
      alert('Enter a valid phone number.')
      return
    }

    if (form.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email)) {
      alert('Enter a valid email address.')
      return
    }

    const duplicate = suppliers.some(supplier =>
      supplier.name.toLowerCase() === form.name.trim().toLowerCase() &&
      supplier.id !== editingId
    )

    if (duplicate) {
      alert('A supplier with this name already exists.')
      return
    }

    const supplierData = {
      supplier_name: form.name.trim(),
      phone: form.phone.trim(),
      email: form.email.trim(),
      address: form.address.trim()
    }

    try {
      if (editingId !== null) {
        await apiRequest(`/suppliers/${editingId}`, {
          method: 'PUT',
          body: supplierData
        })
      } else {
        await apiRequest('/suppliers', {
          method: 'POST',
          body: supplierData
        })
      }

      await loadSuppliers()

      setShowForm(false)
      setForm(emptyForm)
      setEditingId(null)
    } catch (error) {
      alert(error.message)
    }
  }

  const deleteSupplier = async id => {
    if (window.confirm('Are you sure you want to delete this supplier?')) {
      try {
        await apiRequest(`/suppliers/${id}`, {
          method: 'DELETE'
        })

        setSuppliers(prev =>
          prev.filter(supplier => supplier.id !== id)
        )
      } catch (error) {
        alert(error.message)
      }
    }
  }

  return (
    <div className="suppliers-page">
      <div className="suppliers-heading">
        <div>
          <h1>Supplier Management</h1>
          <p>Manage your suppliers and their contact information.</p>
        </div>
        <button className="primary-button" onClick={openAddForm}>
          <Plus size={17} /> Add Supplier
        </button>
      </div>

      <div className="suppliers-summary">
        <div className="suppliers-summary-card">
          <div className="category-icon purple"><Truck size={21} /></div>
          <div>
            <p>Total Suppliers</p>
            <h2>{suppliers.length}</h2>
          </div>
        </div>
        <div className="suppliers-summary-card">
          <div className="category-icon blue"><Users size={21} /></div>
          <div>
            <p>Filtered Results</p>
            <h2>{filteredSuppliers.length}</h2>
          </div>
        </div>
      </div>

      <section className="panel suppliers-list-panel">
        <div className="suppliers-toolbar">
          <div>
            <h2>All Suppliers</h2>
            <p>{filteredSuppliers.length} suppliers found</p>
          </div>
          <div className="suppliers-search">
            <Search size={18} />
            <input
              type="text"
              placeholder="Search suppliers..."
              value={search}
              onChange={event => setSearch(event.target.value)}
            />
          </div>
        </div>

        {loadError && <div className="module-error" role="alert"><span>{loadError}</span><button className="secondary-button" onClick={() => void loadSuppliers()}>Retry</button></div>}
        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>SUPPLIER NAME</th>
                <th>PHONE</th>
                <th>EMAIL</th>
                <th>PRODUCTS</th>
                <th>ADDRESS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredSuppliers.length > 0 ? filteredSuppliers.map(supplier => (
                <tr key={supplier.id}>
                  <td>SUP{String(supplier.id).slice(-3).padStart(3, '0')}</td>
                  <td><button className="catalog-name-button" onClick={() => setDetail(supplier)}>{supplier.name}</button></td>
                  <td>{supplier.phone}</td>
                  <td>{supplier.email || '—'}</td>
                  <td>{supplier.productCount}</td>
                  <td>{supplier.address || '—'}</td>
                  <td>
                    <div className="category-actions">
                      <button className="icon-button edit" title="Edit" onClick={() => openEditForm(supplier)}>
                        <Pencil size={16} />
                      </button>
                      <button className="icon-button delete" title="Delete" onClick={() => deleteSupplier(supplier.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              )) : (
                <tr><td colSpan="7" className="empty-state">{loading ? 'Loading suppliers…' : suppliers.length ? 'No suppliers match your search.' : 'No suppliers have been added yet.'}</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {detail && <div className="inventory-modal-overlay" onClick={() => setDetail(null)}>
        <section className="inventory-modal catalog-detail" role="dialog" aria-modal="true" aria-label={detail.name} onClick={event => event.stopPropagation()}>
          <button className="modal-close" aria-label="Close supplier details" onClick={() => setDetail(null)}><X size={20} /></button>
          <h2>{detail.name}</h2>
          <div className="sale-product-availability"><span>Phone</span><strong>{detail.phone || '—'}</strong><span>Email</span><strong>{detail.email || '—'}</strong><span>Address</span><strong>{detail.address || '—'}</strong></div>
          <h3>Associated products</h3>
          {detail.products.length ? <div className="supplier-detail-list">{detail.products.map(product => <div className="catalog-product-link" key={product.product_id}><ProductImage className="catalog-thumb" url={product.image_url} /><span><strong>{product.product_name}</strong><small>{product.stock_quantity} units in stock</small></span></div>)}</div> : <p>No associated products.</p>}
          <h3>Purchase history</h3>
          <p>Total INR {detail.purchases.reduce((sum, purchase) => sum + Number(purchase.total_cost || 0), 0).toLocaleString('en-IN')}</p>
          {detail.purchases.length ? <div className="supplier-detail-list">{detail.purchases.map(purchase => <div key={purchase.purchase_id}>PUR-{purchase.purchase_id} / {purchase.timestamp ? new Date(purchase.timestamp).toLocaleDateString('en-IN') : 'Date unavailable'} / INR {Number(purchase.total_cost).toLocaleString('en-IN')}</div>)}</div> : <p>No purchases recorded.</p>}
        </section>
      </div>}

      {showForm && (
        <div className="inventory-modal-overlay" onClick={() => setShowForm(false)}>
          <form className="inventory-modal" onSubmit={saveSupplier} onClick={event => event.stopPropagation()}>
            <div className="inventory-modal-heading">
              <div>
                <h2>{editingId !== null ? 'Edit Supplier' : 'Add New Supplier'}</h2>
                <p>Enter supplier contact details.</p>
              </div>
              <button type="button" className="modal-close" onClick={() => setShowForm(false)}>
                <X size={19} />
              </button>
            </div>

            <label>Supplier Name *</label>
            <input required value={form.name} onChange={event => setForm({ ...form, name: event.target.value })} placeholder="Enter supplier name" />

            <label>Phone Number *</label>
            <input required value={form.phone} onChange={event => setForm({ ...form, phone: event.target.value })} placeholder="Enter phone number" />

            <label>Email Address</label>
            <input type="email" value={form.email} onChange={event => setForm({ ...form, email: event.target.value })} placeholder="Enter email address" />

            <label>Address</label>
            <textarea value={form.address} onChange={event => setForm({ ...form, address: event.target.value })} placeholder="Enter supplier address" />

            <div className="inventory-modal-actions">
              <button type="button" className="cancel-button" onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="primary-button">{editingId !== null ? 'Save Changes' : 'Add Supplier'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Suppliers
