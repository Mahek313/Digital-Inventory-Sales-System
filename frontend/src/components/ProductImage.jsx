import { useState } from 'react'
import { validImageUrl } from '../imageUrl'

export default function ProductImage({ url, alt = '', className = '' }) {
  const imageUrl = validImageUrl(url)
  const [failedUrl, setFailedUrl] = useState('')
  const fallback = !imageUrl || failedUrl === imageUrl
  return <img className={`${className}${fallback ? ' is-placeholder' : ''}`} src={fallback ? '/product-image-placeholder.svg' : imageUrl}
    alt={alt} loading="lazy" decoding="async" onError={() => { if (!fallback) setFailedUrl(imageUrl) }} />
}
