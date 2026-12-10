const jwt = require('jsonwebtoken');
const { loadEnv } = require('../config/env');
const AppError = require('../utils/AppError');
const asyncHandler = require('../utils/asyncHandler');
const adminRepository = require('../repositories/admin.repository');

const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

function extractBearerToken(req) {
  const header = req.get('authorization');
  if (typeof header !== 'string') {
    return null;
  }

  const match = header.match(/^Bearer\s+(\S+)$/i);
  return match ? match[1] : null;
}

const authenticate = asyncHandler(async (req, res, next) => {
  const token = extractBearerToken(req);
  if (!token) {
    throw new AppError(401, 'Autentikasi diperlukan. Silakan login terlebih dahulu.');
  }

  const env = loadEnv();
  let payload;
  try {
    payload = jwt.verify(token, env.jwtSecret, {
      algorithms: ['HS256']
    });
  } catch (err) {
    if (err && err.name === 'TokenExpiredError') {
      throw new AppError(401, 'Sesi Anda telah berakhir. Silakan login kembali.');
    }
    throw new AppError(401, 'Token autentikasi tidak valid.');
  }

  if (!payload || typeof payload !== 'object' || typeof payload.sub !== 'string' || !UUID_PATTERN.test(payload.sub)) {
    throw new AppError(401, 'Token autentikasi tidak valid.');
  }

  // Muat ulang profil admin dari PostgreSQL pada setiap request untuk memblokir token akun yang sudah dihapus
  const admin = await adminRepository.findById(payload.sub);
  if (!admin) {
    throw new AppError(401, 'Sesi tidak valid atau akun admin tidak ditemukan. Silakan login kembali.');
  }

  req.admin = {
    id: admin.id,
    username: admin.username,
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role
  };

  return next();
});

function authorize(...roles) {
  return function authorizeMiddleware(req, res, next) {
    if (!req.admin) {
      return next(new AppError(401, 'Autentikasi diperlukan. Silakan login terlebih dahulu.'));
    }

    if (roles.length === 0 || !roles.includes(req.admin.role)) {
      return next(new AppError(403, 'Anda tidak memiliki hak akses untuk tindakan ini.'));
    }

    return next();
  };
}

module.exports = {
  authenticate,
  authorize
};
