import { useMemo, useState } from 'react'
import { Plus, Search, Truck, Pencil, Trash2, X, Users } from 'lucide-react'

const initialSuppliers = [
  { id: 1, name: 'Tech Supplies', phone: '9876543210', email: 'tech@example.com', address: 'Bengaluru' },
  { id: 2, name: 'Office World', phone: '9876501234', email: 'office@example.com', address: 'Mysuru' },
  { id: 3, name: 'Global Electronics', phone: '9988776655', email: 'global@example.com', address: 'Chennai' },
]

const emptyForm = { name: '', phone: '', email: '', address: '' }

function Suppliers() {
  const [suppliers, setSuppliers] = useState(initialSuppliers)
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState(emptyForm)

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
      address: supplier.address,
    })
    setShowForm(true)
  }

  const saveSupplier = event => {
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

    if (editingId) {
      setSuppliers(prev => prev.map(supplier =>
        supplier.id === editingId
          ? { ...supplier, ...form, name: form.name.trim() }
          : supplier
      ))
    } else {
      setSuppliers(prev => [
        ...prev,
        { ...form, name: form.name.trim(), id: Date.now() },
      ])
    }

    setShowForm(false)
    setForm(emptyForm)
    setEditingId(null)
  }

  const deleteSupplier = id => {
    if (window.confirm('Are you sure you want to delete this supplier?')) {
      setSuppliers(prev => prev.filter(supplier => supplier.id !== id))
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

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>SUPPLIER NAME</th>
                <th>PHONE</th>
                <th>EMAIL</th>
                <th>ADDRESS</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filteredSuppliers.length > 0 ? filteredSuppliers.map(supplier => (
                <tr key={supplier.id}>
                  <td>SUP{String(supplier.id).slice(-3).padStart(3, '0')}</td>
                  <td><strong>{supplier.name}</strong></td>
                  <td>{supplier.phone}</td>
                  <td>{supplier.email || '—'}</td>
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
                <tr><td colSpan="6" className="empty-state">No suppliers found.</td></tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="inventory-modal-overlay" onClick={() => setShowForm(false)}>
          <form className="inventory-modal" onSubmit={saveSupplier} onClick={event => event.stopPropagation()}>
            <div className="inventory-modal-heading">
              <div>
                <h2>{editingId ? 'Edit Supplier' : 'Add New Supplier'}</h2>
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
              <button type="submit" className="primary-button">{editingId ? 'Save Changes' : 'Add Supplier'}</button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Suppliers
