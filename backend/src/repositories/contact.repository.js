const { query } = require('../config/database');

const CONTACT_COLUMNS =
  'id, sender_name, sender_contact, topic, message, status, created_at, updated_at';

function mapContact(row) {
  return {
    id: Number(row.id),
    senderName: row.sender_name,
    senderContact: row.sender_contact,
    topic: row.topic,
    message: row.message,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at
  };
}

function escapeLikePattern(value) {
  return value.replace(/[!%_]/g, '!$&');
}

async function createContact({ senderName, senderContact, topic, message }) {
  const result = await query(
    `INSERT INTO contact_messages (sender_name, sender_contact, topic, message)
     VALUES ($1, $2, $3, $4)
     RETURNING ${CONTACT_COLUMNS}`,
    [senderName, senderContact, topic, message]
  );

  return mapContact(result.rows[0]);
}

async function listContacts({ status, search, page, limit }) {
  const whereClauses = [];
  const params = [];

  if (status) {
    params.push(status);
    whereClauses.push(`status = $${params.length}`);
  }

  if (search) {
    params.push(`%${escapeLikePattern(search)}%`);
    const placeholder = `$${params.length}`;
    whereClauses.push(
      `(sender_name ILIKE ${placeholder} ESCAPE '!' OR sender_contact ILIKE ${placeholder} ESCAPE '!' OR topic ILIKE ${placeholder} ESCAPE '!' OR message ILIKE ${placeholder} ESCAPE '!')`
    );
  }

  const whereSql = whereClauses.length > 0 ? `WHERE ${whereClauses.join(' AND ')}` : '';
  const offset = (page - 1) * limit;
  const rowParams = [...params, limit, offset];

  const [countRes, summaryRes, rowsRes] = await Promise.all([
    query(`SELECT COUNT(*)::int AS total FROM contact_messages ${whereSql}`, params),
    query(
      `SELECT
         COUNT(*)::int AS total,
         COUNT(*) FILTER (WHERE status = 'belum_dibaca')::int AS belum_dibaca,
         COUNT(*) FILTER (WHERE status = 'sudah_dibaca')::int AS sudah_dibaca,
         COUNT(*) FILTER (WHERE status = 'ditindaklanjuti')::int AS ditindaklanjuti
       FROM contact_messages`
    ),
    query(
      `SELECT ${CONTACT_COLUMNS}
       FROM contact_messages
       ${whereSql}
       ORDER BY created_at DESC, id DESC
       LIMIT $${params.length + 1} OFFSET $${params.length + 2}`,
      rowParams
    )
  ]);

  const summaryRow = summaryRes.rows[0];
  return {
    items: rowsRes.rows.map(mapContact),
    total: Number(countRes.rows[0].total),
    summary: {
      total: Number(summaryRow.total),
      belum_dibaca: Number(summaryRow.belum_dibaca),
      sudah_dibaca: Number(summaryRow.sudah_dibaca),
      ditindaklanjuti: Number(summaryRow.ditindaklanjuti)
    }
  };
}

async function findContactById(id) {
  const result = await query(
    `SELECT ${CONTACT_COLUMNS}
     FROM contact_messages
     WHERE id = $1
     LIMIT 1`,
    [id]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapContact(result.rows[0]);
}

async function updateContactStatus(id, status) {
  const result = await query(
    `UPDATE contact_messages
     SET status = $2, updated_at = NOW()
     WHERE id = $1
     RETURNING ${CONTACT_COLUMNS}`,
    [id, status]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return mapContact(result.rows[0]);
}

async function deleteContactById(id) {
  const result = await query(
    `DELETE FROM contact_messages
     WHERE id = $1
     RETURNING id`,
    [id]
  );

  if (result.rows.length === 0) {
    return null;
  }

  return { id: Number(result.rows[0].id) };
}

module.exports = {
  createContact,
  findContactById,
  listContacts,
  updateContactStatus,
  deleteContactById
};
