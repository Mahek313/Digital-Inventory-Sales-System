class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

function fail(status, code, message) {
  throw new ApiError(status, code, message);
}

function errorHandler(error, req, res, _next) {
  if (error instanceof ApiError) {
    return res.status(error.status).json({
      success: false,
      error: { code: error.code, message: error.message },
    });
  }

  if (error && error.code === 'SQLITE_CONSTRAINT_FOREIGNKEY') {
    return res.status(409).json({
      success: false,
      error: { code: 'FOREIGN_KEY_RESTRICTED', message: 'This record is referenced by another record and cannot be deleted.' },
    });
  }

  if (error && (error.type === 'entity.parse.failed' || error.type === 'entity.too.large')) {
    return res.status(400).json({
      success: false,
      error: { code: 'INVALID_JSON', message: 'Request body must be valid JSON.' },
    });
  }

  console.error('Unhandled API error:', error && error.message ? error.message : error);
  return res.status(500).json({
    success: false,
    error: { code: 'INTERNAL_SERVER_ERROR', message: 'An unexpected server error occurred.' },
  });
}

module.exports = { ApiError, fail, errorHandler };
