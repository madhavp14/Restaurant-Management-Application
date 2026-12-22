const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/response');
const kitchenService = require('../services/kitchen.service');

const getQueue = asyncHandler(async (req, res) => {
  const queue = await kitchenService.getKitchenQueue();
  return sendSuccess(res, { tickets: queue });
});

const updateLineStatus = asyncHandler(async (req, res) => {
  const ticket = await kitchenService.updateTicketLineStatus({
    ticketId: req.params.id,
    lineId: req.params.lineId,
    nextStatus: req.body.status,
    userId: req.user._id,
    userRole: req.user.role,
    io: req.app.get('io'),
  });
  return sendSuccess(res, { ticket });
});

module.exports = { getQueue, updateLineStatus };
