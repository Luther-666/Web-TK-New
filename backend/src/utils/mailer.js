const nodemailer = require('nodemailer');
const AppError = require('./AppError');

function getSmtpConfig() {
  const user = String(process.env.SMTP_USER || '').trim();
  const pass = String(process.env.SMTP_PASS || '').replace(/\s+/g, '');
  const host = String(process.env.SMTP_HOST || 'smtp.gmail.com').trim();
  const port = Number(process.env.SMTP_PORT || 465);
  const secureEnv = process.env.SMTP_SECURE;
  const secure =
    secureEnv !== undefined && secureEnv !== ''
      ? String(secureEnv).toLowerCase() === 'true' || String(secureEnv) === '1'
      : port === 465;
  const fromName = String(
    process.env.SMTP_FROM_NAME || "Bustanul Athfal 'Aisyiyah Pacitan"
  ).trim();

  return { user, pass, host, port, secure, fromName };
}

function isMailerConfigured() {
  const cfg = getSmtpConfig();
  return Boolean(cfg.user && cfg.pass);
}

async function sendEmail({ to, subject, text, html, replyTo }) {
  const cfg = getSmtpConfig();
  if (!cfg.user || !cfg.pass) {
    throw new AppError(
      503,
      'Pengiriman email langsung belum aktif. Tambahkan SMTP_USER (alamat Gmail sekolah) dan SMTP_PASS (App Password 16 huruf) pada Environment Variables Vercel.'
    );
  }

  const transporter = nodemailer.createTransport({
    host: cfg.host,
    port: cfg.port,
    secure: cfg.secure,
    auth: {
      user: cfg.user,
      pass: cfg.pass
    },
    connectionTimeout: 10000,
    greetingTimeout: 10000,
    socketTimeout: 15000
  });

  try {
    const info = await transporter.sendMail({
      from: `"${cfg.fromName.replace(/"/g, '')}" <${cfg.user}>`,
      to,
      replyTo: replyTo || cfg.user,
      subject,
      text,
      html
    });
    return {
      messageId: info.messageId || null,
      accepted: Array.isArray(info.accepted) ? info.accepted : [to]
    };
  } catch (err) {
    throw new AppError(
      502,
      'Gagal mengirim email melalui server SMTP. Periksa kembali SMTP_USER dan App Password (SMTP_PASS) di Vercel.'
    );
  }
}

module.exports = {
  getSmtpConfig,
  isMailerConfigured,
  sendEmail
};
