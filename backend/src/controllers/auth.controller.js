const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const authService = require('../services/auth.service');

const login = asyncHandler(async (req, res) => {
  const result = await authService.login(req.body);

  return sendSuccess(res, {
    statusCode: 200,
    message: 'Login berhasil.',
    data: result
  });
});

const getMe = asyncHandler(async (req, res) => {
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Profil admin berhasil dimuat.',
    data: {
      admin: authService.toAdminProfile(req.admin)
    }
  });
});

module.exports = {
  login,
  getMe
};
