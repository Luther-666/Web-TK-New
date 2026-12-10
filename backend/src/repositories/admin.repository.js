const { query } = require('../config/database');

function mapAdminPublic(row) {
  return {
    id: row.id,
    username: row.username,
    email: row.email,
    fullName: row.full_name,
    role: row.role,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

async function findByIdentifier(identifier) {
  const result = await query(
    `SELECT id, username, email, password_hash, full_name, role, created_at, updated_at
     FROM admins
     WHERE LOWER(username) = LOWER($1) OR LOWER(email) = LOWER($1)
     LIMIT 1`,
    [identifier]
  );

  if (result.rows.length === 0) {
    return null;
  }

  const row = result.rows[0];
  return {
    ...mapAdminPublic(row),
    passwordHash: row.password_hash
  };
}

async function findById(id) {
  const result = await query(
    `SELECT id, username, email, full_name, role, created_at, updated_at
     FROM admins
     WHERE id = $1
     LIMIT 1`,
    [id]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapAdminPublic(result.rows[0]);
}

module.exports = {
  findByIdentifier,
  findById
};
