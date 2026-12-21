const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const AppError = require('../utils/AppError');
const paymentsService = require('../services/payments.service');

const recordPayment = asyncHandler(async (req, res) => {
  const billId = req.params.id || req.body.billId;
  if (!billId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'billId is required');
  }
  const result = await paymentsService.recordPayment({
    billId,
    splitIndex: req.body.splitIndex,
    amount: req.body.amount,
    method: req.body.method,
    reference: req.body.reference,
    userId: req.user._id,
  });
  return sendSuccess(res, result, 201);
});

const listPayments = asyncHandler(async (req, res) => {
  const payments = await paymentsService.listPayments(req.query);
  return sendSuccess(res, { payments });
});

module.exports = { recordPayment, listPayments };
