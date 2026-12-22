const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const AppError = require('../utils/AppError');
const billsService = require('../services/bills.service');

const createBill = asyncHandler(async (req, res) => {
  const ticketId = req.params.id || req.body.ticketId;
  if (!ticketId) {
    throw new AppError(400, 'VALIDATION_ERROR', 'ticketId is required');
  }
  const bill = await billsService.createBillForTicket({
    ticketId,
    taxAmount: req.body.taxAmount,
    discount: req.body.discount,
  });
  return sendSuccess(res, { bill }, 201);
});

const listBills = asyncHandler(async (req, res) => {
  const bills = await billsService.listBills();
  return sendSuccess(res, { bills });
});

const getBill = asyncHandler(async (req, res) => {
  const bill = await billsService.getBillById(req.params.id);
  return sendSuccess(res, { bill });
});

const splitBill = asyncHandler(async (req, res) => {
  const bill = await billsService.splitBill({
    billId: req.params.id,
    mode: req.body.mode,
    count: req.body.count,
    splits: req.body.splits,
  });
  return sendSuccess(res, { bill });
});

module.exports = { createBill, listBills, getBill, splitBill };
