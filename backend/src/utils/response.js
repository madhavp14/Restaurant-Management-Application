// Standard success envelope matching the API contract: { success, data, error }.
function sendSuccess(res, data, statusCode = 200) {
  return res.status(statusCode).json({
    success: true,
    data,
    error: null,
  });
}

module.exports = { sendSuccess };

