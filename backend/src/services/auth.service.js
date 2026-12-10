const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const { loadEnv } = require('../config/env');
const AppError = require('../utils/AppError');
const adminRepository = require('../repositories/admin.repository');

const INVALID_CREDENTIALS_MESSAGE = 'Username/email atau password salah.';
// Hash bcrypt valid berbiaya 10 untuk menjaga waktu verifikasi tetap seragam saat akun tidak ditemukan
const DUMMY_BCRYPT_HASH = '$2a$10$N9qo8uLOickgx2ZMRZoMyeIjZAgcfl7p92ldGxad68LJZdL17lhWy';

function toAdminProfile(admin) {
  return {
    id: admin.id,
    username: admin.username,
    email: admin.email,
    fullName: admin.fullName,
    role: admin.role
  };
}

async function login({ identifier, password }) {
  const admin = await adminRepository.findByIdentifier(identifier);
  if (!admin) {
    await bcrypt.compare(password, DUMMY_BCRYPT_HASH);
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const passwordMatches = await bcrypt.compare(password, admin.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, INVALID_CREDENTIALS_MESSAGE);
  }

  const env = loadEnv();
  const token = jwt.sign(
    {
      sub: admin.id,
      role: admin.role,
      username: admin.username
    },
    env.jwtSecret,
    {
      algorithm: 'HS256',
      expiresIn: env.jwtExpiresIn
    }
  );

  return {
    token,
    expiresIn: env.jwtExpiresIn,
    admin: toAdminProfile(admin)
  };
}

module.exports = {
  login,
  toAdminProfile
};
