const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const contactService = require('../services/contact.service');

const createPublicContact = asyncHandler(async (req, res) => {
  const created = await contactService.submitContact(req.body);

  return sendSuccess(res, {
    statusCode: 201,
    message: 'Pesan Anda berhasil dikirim dan tersimpan.',
    data: created
  });
});

const listAdminContacts = asyncHandler(async (req, res) => {
  const result = await contactService.listAdminContacts(req.query);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Daftar pesan kontak berhasil dimuat.',
    data: result.items,
    meta: result.meta
  });
});

const updateContactStatus = asyncHandler(async (req, res) => {
  const updated = await contactService.updateContactStatus(req.params.id, req.body.status);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Status pesan kontak berhasil diperbarui.',
    data: updated
  });
});

const replyContactByEmail = asyncHandler(async (req, res) => {
  const result = await contactService.replyContactByEmail(req.params.id, req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: `Balasan email berhasil dikirim ke ${result.emailSentTo}.`,
    data: result
  });
});

const deleteContact = asyncHandler(async (req, res) => {
  const deleted = await contactService.deleteContact(req.params.id);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Pesan kontak berhasil dihapus.',
    data: deleted
  });
});

module.exports = {
  createPublicContact,
  listAdminContacts,
  updateContactStatus,
  replyContactByEmail,
  deleteContact
};
