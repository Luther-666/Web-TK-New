const AppError = require('../utils/AppError');
const contactRepository = require('../repositories/contact.repository');

async function submitContact(payload) {
  return contactRepository.createContact(payload);
}

async function listAdminContacts({ status, search, page, limit }) {
  const { items, total, summary } = await contactRepository.listContacts({
    status,
    search,
    page,
    limit
  });

  const totalPages = total === 0 ? 0 : Math.ceil(total / limit);

  return {
    items,
    meta: {
      page,
      limit,
      total,
      totalPages,
      summary
    }
  };
}

async function updateContactStatus(id, status) {
  const updated = await contactRepository.updateContactStatus(id, status);
  if (!updated) {
    throw new AppError(404, 'Pesan kontak tidak ditemukan.');
  }
  return updated;
}

async function deleteContact(id) {
  const deleted = await contactRepository.deleteContactById(id);
  if (!deleted) {
    throw new AppError(404, 'Pesan kontak tidak ditemukan.');
  }
  return deleted;
}

module.exports = {
  submitContact,
  listAdminContacts,
  updateContactStatus,
  deleteContact
};
