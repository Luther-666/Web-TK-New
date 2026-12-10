const { MulterError } = require('multer');
const AppError = require('../utils/AppError');
const { sendError } = require('../utils/response');

const PG_ERROR_MAP = {
  '22P02': {
    statusCode: 400,
    message: 'Format parameter atau identifier tidak valid.'
  },
  '23505': {
    statusCode: 409,
    message: 'Data yang dikirim sudah terdaftar atau bentrok dengan data yang ada.'
  },
  '23503': {
    statusCode: 400,
    message: 'Referensi data terkait tidak ditemukan atau tidak valid.'
  }
};

function notFoundHandler(req, res) {
  return sendError(res, {
    statusCode: 404,
    message: 'Endpoint API tidak ditemukan.'
  });
}

function errorHandler(err, req, res, next) {
  if (res.headersSent) {
    return next(err);
  }

  if (
    err instanceof AppError ||
    (err && err.isOperational === true && typeof err.statusCode === 'number')
  ) {
    return sendError(res, {
      statusCode: err.statusCode,
      message: err.message,
      errors: err.errors
    });
  }

  if (err && (err.code === 'CORS_NOT_ALLOWED' || err.name === 'CorsError')) {
    return sendError(res, {
      statusCode: 403,
      message: 'Origin tidak diizinkan oleh kebijakan CORS.'
    });
  }

  if (
    err instanceof SyntaxError &&
    (err.type === 'entity.parse.failed' || (err.status === 400 && 'body' in err))
  ) {
    return sendError(res, {
      statusCode: 400,
      message: 'Format JSON pada request tidak valid.'
    });
  }

  if (err && err.type === 'entity.too.large') {
    return sendError(res, {
      statusCode: 413,
      message: 'Ukuran payload melebihi batas maksimal yang diizinkan.'
    });
  }

  if (err instanceof MulterError || (err && err.name === 'MulterError')) {
    if (err.code === 'LIMIT_FILE_SIZE') {
      return sendError(res, {
        statusCode: 413,
        message: 'Ukuran berkas melebihi batas maksimal 2 MB.'
      });
    }
    return sendError(res, {
      statusCode: 400,
      message: 'Format atau jumlah berkas unggahan tidak valid.'
    });
  }

  if (err && err.name === 'ZodError' && Array.isArray(err.issues)) {
    const errors = err.issues.map((issue) => ({
      field: issue.path && issue.path.length > 0 ? issue.path.join('.') : 'body',
      message: issue.message
    }));
    return sendError(res, {
      statusCode: 400,
      message: 'Data yang dikirim tidak valid.',
      errors
    });
  }

  if (err && typeof err.code === 'string' && PG_ERROR_MAP[err.code]) {
    const mapped = PG_ERROR_MAP[err.code];
    return sendError(res, mapped);
  }

  if (process.env.NODE_ENV !== 'test') {
    console.error('[errorHandler]', err && err.message ? err.message : 'Internal server error');
  }

  return sendError(res, {
    statusCode: 500,
    message: 'Terjadi kesalahan internal pada server. Silakan coba beberapa saat lagi.'
  });
}

module.exports = {
  notFoundHandler,
  errorHandler
};
