export function validImageUrl(value) {
  if (!value?.trim()) return ''
  if (/^\/assets\/products\/(grocery|stationery|hardware|beauty)\/\d{2}\.svg$/.test(value)) return value
  try {
    const url = new URL(value.trim())
    return ['http:', 'https:'].includes(url.protocol) ? url.href : ''
  } catch { return '' }
}
