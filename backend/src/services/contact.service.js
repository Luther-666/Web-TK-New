const AppError = require('../utils/AppError');
const mailer = require('../utils/mailer');
const contactRepository = require('../repositories/contact.repository');

const SIMPLE_EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

async function replyContactByEmail(id, { subject, replyMessage }) {
  const contact = await contactRepository.findContactById(id);
  if (!contact) {
    throw new AppError(404, 'Pesan kontak tidak ditemukan.');
  }

  const recipientEmail = String(contact.senderContact || '').trim();
  if (!SIMPLE_EMAIL_REGEX.test(recipientEmail)) {
    throw new AppError(
      400,
      'Pengirim tidak mencantumkan alamat email yang valid. Gunakan tombol WhatsApp untuk membalas.'
    );
  }

  const textBody = [
    `Assalamu'alaikum Bapak/Ibu ${contact.senderName},`,
    '',
    replyMessage,
    '',
    '---',
    'Pesan asli Anda:',
    `Topik: ${contact.topic}`,
    contact.message,
    '',
    "Salam hangat,",
    "Tata Usaha Bustanul Athfal 'Aisyiyah Pacitan",
    'https://aba-pacitan.vercel.app'
  ].join('\n');

  const htmlReply = escapeHtml(replyMessage).replace(/\r?\n/g, '<br>');
  const htmlOriginal = escapeHtml(contact.message).replace(/\r?\n/g, '<br>');

  const htmlBody = `
    <div style="font-family: Arial, sans-serif; max-width: 600px; margin: 0 auto; color: #1f2937; line-height: 1.6;">
      <div style="background: #15803d; color: #ffffff; padding: 16px 20px; border-radius: 10px 10px 0 0;">
        <h2 style="margin: 0; font-size: 18px;">Bustanul Athfal 'Aisyiyah Pacitan</h2>
        <p style="margin: 4px 0 0; font-size: 12px; opacity: 0.9;">Balasan Pesan Kontak Resmi Sekolah</p>
      </div>
      <div style="border: 1px solid #e5e7eb; border-top: none; padding: 20px; border-radius: 0 0 10px 10px; background: #ffffff;">
        <p style="margin-top: 0;">Assalamu'alaikum Bapak/Ibu <strong>${escapeHtml(contact.senderName)}</strong>,</p>
        <div style="margin: 14px 0; font-size: 14px;">${htmlReply}</div>
        <hr style="border: none; border-top: 1px solid #e5e7eb; margin: 20px 0;">
        <div style="background: #f9fafb; border-left: 3px solid #15803d; padding: 12px 14px; font-size: 13px; color: #4b5563;">
          <p style="margin: 0 0 6px;"><strong>Pesan asli Anda (${escapeHtml(contact.topic)}):</strong></p>
          <p style="margin: 0;">${htmlOriginal}</p>
        </div>
        <p style="margin: 20px 0 0; font-size: 13px; color: #4b5563;">
          Salam hangat,<br>
          <strong>Tata Usaha Bustanul Athfal 'Aisyiyah Pacitan</strong><br>
          <a href="https://aba-pacitan.vercel.app" style="color: #15803d;">aba-pacitan.vercel.app</a>
        </p>
      </div>
    </div>
  `.trim();

  const mailResult = await mailer.sendEmail({
    to: recipientEmail,
    subject,
    text: textBody,
    html: htmlBody
  });

  const updated = await contactRepository.updateContactStatus(id, 'ditindaklanjuti');

  return {
    contact: updated || contact,
    emailSentTo: recipientEmail,
    subject,
    messageId: mailResult.messageId
  };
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
  replyContactByEmail,
  deleteContact
};
