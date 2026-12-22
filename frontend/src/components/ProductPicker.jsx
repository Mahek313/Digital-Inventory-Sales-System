import { useRef, useState } from 'react'
import { ChevronDown, Search } from 'lucide-react'
import ProductImage from './ProductImage'

export default function ProductPicker({ products, value, onChange, sales = false }) {
  const details = useRef(null)
  const [query, setQuery] = useState('')
  const selected = products.find(product => String(product.id) === String(value))
  const matches = products.filter(product => (!sales || product.stock > 0) &&
    (product.name.toLowerCase().includes(query.toLowerCase()) || String(product.id).includes(query)))

  return <div className="product-picker">
    <span className="product-picker-label">Select product</span>
    <details ref={details}>
      <summary><span>{selected?.name || 'Choose a product'}</span><ChevronDown size={17} /></summary>
      <div className="product-picker-options">
        <label className="product-picker-search"><Search size={16} /><input type="search" aria-label="Search product options" placeholder="Search products…" value={query} onChange={event => setQuery(event.target.value)} /></label>
        <div className="product-picker-list">
          {matches.map(product => <button type="button" key={product.id} aria-pressed={String(product.id) === String(value)} onClick={() => {
            onChange(String(product.id))
            setQuery('')
            if (details.current) details.current.open = false
          }}>
            <ProductImage className="catalog-thumb" url={product.imageUrl} />
            <span><strong>{product.name}</strong><small>{product.stock} in stock{sales ? ` · ₹${product.price.toLocaleString('en-IN')}` : ''}</small></span>
          </button>)}
          {!matches.length && <p>No matching products.</p>}
        </div>
      </div>
    </details>
  </div>
}
