
export const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL || '/api').replace(/\/$/, '')

async function requestWithRetry(url, options) {
  const attempts = options.method === 'GET' ? 5 : 1
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const response = await fetch(url, options)
      if ([502, 503, 504].includes(response.status) && attempt < attempts - 1) {
        await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt))
        continue
      }
      return response
    } catch (cause) {
      if (attempt === attempts - 1) {
        throw new Error('Cannot reach the StockWise API. Check that the backend is running and retry.', { cause })
      }
      await new Promise(resolve => setTimeout(resolve, 500 * 2 ** attempt))
    }
  }
}

export async function apiRequest(endpoint, options = {}) {
  const businessProfile = localStorage.getItem('stockwise-business-profile') || 'grocery'
  const requestOptions = {
    method: options.method || 'GET',
    headers: { 'x-stockwise-business-profile': businessProfile },
  }

  if (options.body !== undefined) {
    requestOptions.headers['Content-Type'] = 'application/json'
    requestOptions.body = JSON.stringify(options.body)
  }

  const response = await requestWithRetry(`${API_BASE_URL}${endpoint}`, requestOptions)
  if ([502, 503, 504].includes(response.status)) {
    throw new Error('StockWise API is temporarily unavailable. Check the backend terminal and retry.')
  }
  const result = await response.json().catch(() => null)

  if (!response.ok || !result?.success) {
    const error = new Error(
      result?.error?.message || `HTTP ${response.status}`
    )

    error.status = response.status
    error.code = result?.error?.code || 'API_ERROR'

    throw error
  }

  return result.data
}
