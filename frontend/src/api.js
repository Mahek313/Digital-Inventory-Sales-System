
export const API_BASE_URL = 'http://localhost:3000/api'

export async function apiRequest(endpoint, options = {}) {
  const requestOptions = {
    method: options.method || 'GET',
    headers: {},
  }

  if (options.body !== undefined) {
    requestOptions.headers['Content-Type'] = 'application/json'
    requestOptions.body = JSON.stringify(options.body)
  }

  const response = await fetch(`${API_BASE_URL}${endpoint}`, requestOptions)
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
