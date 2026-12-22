const { fail } = require('./errors');

function bodyObject(body) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    fail(400, 'INVALID_BODY', 'Request body must be a JSON object.');
  }
  return body;
}

function rejectUnknown(body, allowed) {
  const unknown = Object.keys(body).filter((key) => !allowed.includes(key));
  if (unknown.length) {
    fail(400, 'UNKNOWN_FIELDS', `Unsupported field(s): ${unknown.join(', ')}.`);
  }
}

function text(value, field, { required = false, max = 500 } = {}) {
  if (value === undefined || value === null) {
    if (required) fail(400, 'VALIDATION_ERROR', `${field} is required.`);
    return value;
  }
  if (typeof value !== 'string' || value.trim().length === 0 || value.length > max) {
    fail(400, 'VALIDATION_ERROR', `${field} must be a non-empty string of at most ${max} characters.`);
  }
  return value.trim();
}

function imageUrl(value, field = 'image_url') {
  if (value === undefined || value === null || value === '') return null;
  if (typeof value !== 'string' || value.trim().length > 2048) {
    fail(400, 'VALIDATION_ERROR', `${field} must be an HTTP or HTTPS URL of at most 2048 characters, or empty.`);
  }
  const normalized = value.trim();
  if (!normalized) return null;
  let parsed;
  try { parsed = new URL(normalized); } catch { /* Returned as a field validation error below. */ }
  if (!parsed || !['http:', 'https:'].includes(parsed.protocol) || !parsed.hostname) {
    fail(400, 'VALIDATION_ERROR', `${field} must be a valid HTTP or HTTPS URL.`);
  }
  return normalized;
}

function number(value, field, { required = false, min = 0, integer = false } = {}) {
  if (value === undefined || value === null) {
    if (required) fail(400, 'VALIDATION_ERROR', `${field} is required.`);
    return value;
  }
  if (typeof value !== 'number' || !Number.isFinite(value) || value < min || (integer && !Number.isInteger(value))) {
    const type = integer ? 'a whole number' : 'a number';
    fail(400, 'VALIDATION_ERROR', `${field} must be ${type} greater than or equal to ${min}.`);
  }
  return value;
}

function idParam(value, field = 'id') {
  if (!/^\d+$/.test(value) || Number(value) <= 0 || !Number.isSafeInteger(Number(value))) {
    fail(400, 'INVALID_ID', `${field} must be a positive integer.`);
  }
  return Number(value);
}

function optionalId(value, field) {
  return number(value, field, { min: 0, integer: true });
}

function requiredExisting(table, id, field, noun = field) {
  const row = require('../src/db').db.prepare(`SELECT 1 FROM ${table} WHERE ${field} = ?`).get(id);
  if (!row) fail(404, 'RESOURCE_NOT_FOUND', `${noun} not found.`);
}

function dateFilter(query) {
  const { from, to } = query;
  for (const [key, value] of [['from', from], ['to', to]]) {
    const parsed = typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) ? new Date(`${value}T00:00:00Z`) : null;
    const valid = parsed && !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
    if (value !== undefined && !valid) {
      fail(400, 'VALIDATION_ERROR', `${key} must be a valid date in YYYY-MM-DD format.`);
    }
  }
  if (from && to && from > to) fail(400, 'VALIDATION_ERROR', 'from must be on or before to.');
  return { from, to };
}

module.exports = { bodyObject, rejectUnknown, text, imageUrl, number, idParam, optionalId, requiredExisting, dateFilter };
