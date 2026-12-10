const { query } = require('../config/database');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');

const getHealth = asyncHandler(async (req, res) => {
  await query('SELECT 1 AS ok');

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Layanan berjalan dengan baik.',
    data: {
      status: 'ok',
      database: 'connected',
      timestamp: new Date().toISOString()
    }
  });
});

module.exports = {
  getHealth
};
