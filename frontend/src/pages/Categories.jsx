
import { useState, useEffect } from 'react'
import { apiRequest } from '../api'
import { Plus, Search, Tags, Pencil, Trash2, X, Package } from 'lucide-react'

function Categories() {
  const [categories, setCategories] = useState([])
  const [search, setSearch] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [form, setForm] = useState({ name: '', description: '' })

  const loadCategories = async () => {
    try {
      const data = await apiRequest('/categories')
      setCategories(data.map(category => ({
        id: category.category_id,
        name: category.category_name,
        description: category.description || ''
      })))
    } catch (error) {
      alert(error.message)
    }
  }

  useEffect(() => {
    const timer = window.setTimeout(() => { void loadCategories() }, 0)
    return () => window.clearTimeout(timer)
  }, [])

  const filtered = categories.filter(category =>
    category.name.toLowerCase().includes(search.toLowerCase()) ||
    category.description.toLowerCase().includes(search.toLowerCase())
  )

  const openAddForm = () => {
    setEditingId(null)
    setForm({ name: '', description: '' })
    setShowForm(true)
  }

  const openEditForm = category => {
    setEditingId(category.id)
    setForm({ name: category.name, description: category.description })
    setShowForm(true)
  }

  const saveCategory = async e => {
    e.preventDefault()

    const name = form.name.trim()
    const description = form.description.trim()

    if (!name) {
      alert('Please enter a category name.')
      return
    }

    const duplicate = categories.some(category =>
      category.name.toLowerCase() === name.toLowerCase() &&
      category.id !== editingId
    )

    if (duplicate) {
      alert('This category already exists.')
      return
    }

    try {
      if (editingId !== null) {
        await apiRequest(`/categories/${editingId}`, {
          method: 'PUT',
          body: {
            category_name: name,
            description
          }
        })
      } else {
        await apiRequest('/categories', {
          method: 'POST',
          body: {
            category_name: name,
            description
          }
        })
      }

      await loadCategories()

      setShowForm(false)
      setForm({ name: '', description: '' })
      setEditingId(null)
      alert('Category saved successfully!')
    } catch (error) {
      alert(error.message)
    }
  }

  const deleteCategory = async id => {
    if (!window.confirm('Are you sure you want to delete this category?')) {
      return
    }

    try {
      await apiRequest(`/categories/${id}`, {
        method: 'DELETE'
      })

      await loadCategories()
      alert('Category deleted successfully!')
    } catch (error) {
      alert(error.message)
    }
  }

  return (
    <div className="categories-page">
      <div className="categories-heading">
        <div>
          <h1>Category Management</h1>
          <p>Organize and manage your product categories.</p>
        </div>
        <button className="primary-button" onClick={openAddForm}>
          <Plus size={17} /> Add Category
        </button>
      </div>

      <div className="categories-summary">
        <div className="categories-summary-card">
          <div className="category-icon purple"><Tags size={21} /></div>
          <span>Total Categories</span>
          <strong>{categories.length}</strong>
        </div>
        <div className="categories-summary-card">
          <div className="category-icon blue"><Package size={21} /></div>
          <span>Filtered Results</span>
          <strong>{filtered.length}</strong>
        </div>
      </div>

      <section className="panel categories-list-panel">
        <div className="categories-toolbar">
          <div>
            <h3>All Categories</h3>
            <p>{filtered.length} categories found</p>
          </div>
          <div className="categories-search">
            <Search size={17} />
            <input
              placeholder="Search categories..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
        </div>

        <div className="table-wrapper">
          <table>
            <thead>
              <tr>
                <th>ID</th>
                <th>CATEGORY NAME</th>
                <th>DESCRIPTION</th>
                <th>ACTIONS</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map(category => (
                <tr key={category.id}>
                  <td>CAT{String(category.id).slice(-3).padStart(3, '0')}</td>
                  <td><strong>{category.name}</strong></td>
                  <td>{category.description || '—'}</td>
                  <td>
                    <div className="category-actions">
                      <button className="icon-button edit" title="Edit"
                        onClick={() => openEditForm(category)}>
                        <Pencil size={16} />
                      </button>
                      <button className="icon-button delete" title="Delete"
                        onClick={() => deleteCategory(category.id)}>
                        <Trash2 size={16} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
              {filtered.length === 0 && (
                <tr>
                  <td colSpan="4" className="empty-state">No categories found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      {showForm && (
        <div className="inventory-modal-overlay" onClick={() => setShowForm(false)}>
          <form className="inventory-modal" onSubmit={saveCategory}
            onClick={e => e.stopPropagation()}>
            <div className="inventory-modal-heading">
              <div>
                <h2>{editingId !== null ? 'Edit Category' : 'Add New Category'}</h2>
                <p>Enter category information.</p>
              </div>
              <button type="button" className="modal-close"
                onClick={() => setShowForm(false)}>
                <X size={20} />
              </button>
            </div>

            <label>Category Name
              <input required placeholder="Enter category name"
                value={form.name}
                onChange={e => setForm({ ...form, name: e.target.value })} />
            </label>

            <label>Description
              <textarea rows="3" placeholder="Enter category description"
                value={form.description}
                onChange={e => setForm({ ...form, description: e.target.value })} />
            </label>

            <div className="inventory-modal-actions">
              <button type="button" className="cancel-button"
                onClick={() => setShowForm(false)}>Cancel</button>
              <button type="submit" className="primary-button">
                {editingId !== null ? 'Update Category' : 'Save Category'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  )
}

export default Categories
