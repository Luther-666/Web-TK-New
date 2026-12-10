function sendSuccess(res, { statusCode = 200, message = 'Berhasil.', data = undefined, meta = undefined } = {}) {
  const payload = {
    success: true,
    message
  };

  if (data !== undefined) {
    payload.data = data;
  }

  if (meta !== undefined) {
    payload.meta = meta;
  }

  return res.status(statusCode).json(payload);
}

function sendError(res, { statusCode = 500, message = 'Terjadi kesalahan pada server.', errors = undefined } = {}) {
  const payload = {
    success: false,
    message
  };

  if (Array.isArray(errors) && errors.length > 0) {
    payload.errors = errors;
  }

  return res.status(statusCode).json(payload);
}

module.exports = {
  sendSuccess,
  sendError
};
