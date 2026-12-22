const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const reportsService = require('../services/reports.service');

const sales = asyncHandler(async (req, res) => {
  const report = await reportsService.getSalesReport(req.query);
  return sendSuccess(res, report);
});

const topItems = asyncHandler(async (req, res) => {
  const report = await reportsService.getTopItemsReport(req.query);
  return sendSuccess(res, report);
});

const kitchenTimes = asyncHandler(async (req, res) => {
  const report = await reportsService.getKitchenTimesReport(req.query);
  return sendSuccess(res, report);
});

module.exports = { sales, topItems, kitchenTimes };
