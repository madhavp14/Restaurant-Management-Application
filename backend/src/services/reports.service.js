const { Payment, Ticket } = require('../models');

function buildDateFilter(from, to) {
  if (!from && !to) return null;
  const range = {};
  if (from) range.$gte = new Date(from);
  if (to) {
    const end = new Date(to);
    // Include full end day when a date-only string (YYYY-MM-DD) is passed.
    if (/^\d{4}-\d{2}-\d{2}$/.test(to)) {
      end.setUTCHours(23, 59, 59, 999);
    }
    range.$lte = end;
  }
  return range;
}

/**
 * Summarize sales revenue (integer paise), payment method breakdown, and daily totals
 * using MongoDB aggregation pipelines.
 */
async function getSalesReport({ from, to }) {
  const match = {};
  const dateFilter = buildDateFilter(from, to);
  if (dateFilter) match.paidAt = dateFilter;

  const [result] = await Payment.aggregate([
    { $match: match },
    {
      $facet: {
        totals: [
          {
            $group: {
              _id: null,
              totalRevenue: { $sum: '$amount' },
              paymentCount: { $sum: 1 },
            },
          },
        ],
        byMethod: [
          {
            $group: {
              _id: '$method',
              amount: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
        ],
        daily: [
          {
            $group: {
              _id: { $dateToString: { format: '%Y-%m-%d', date: '$paidAt', timezone: 'UTC' } },
              revenue: { $sum: '$amount' },
              count: { $sum: 1 },
            },
          },
          { $sort: { _id: 1 } },
          { $project: { _id: 0, date: '$_id', revenue: 1, count: 1 } },
        ],
      },
    },
  ]);

  const totals = result?.totals?.[0] || { totalRevenue: 0, paymentCount: 0 };
  const byMethod = {
    cash: { amount: 0, count: 0 },
    card: { amount: 0, count: 0 },
    upi: { amount: 0, count: 0 },
  };
  for (const row of result?.byMethod || []) {
    if (byMethod[row._id]) {
      byMethod[row._id] = { amount: row.amount, count: row.count };
    }
  }

  return {
    totalRevenue: totals.totalRevenue,
    paymentCount: totals.paymentCount,
    byMethod,
    daily: result?.daily || [],
  };
}

/**
 * Rank top-selling menu items by quantity sold and revenue (integer paise) in MongoDB.
 */
async function getTopItemsReport({ from, to, limit = 10 }) {
  const match = { status: { $ne: 'cancelled' } };
  const dateFilter = buildDateFilter(from, to);
  if (dateFilter) match.createdAt = dateFilter;

  const items = await Ticket.aggregate([
    { $match: match },
    { $unwind: '$lines' },
    {
      $addFields: {
        modifiersExtra: { $sum: '$lines.modifiers.extraPrice' },
      },
    },
    {
      $group: {
        _id: '$lines.menuItemId',
        name: { $first: '$lines.nameSnapshot' },
        totalQuantity: { $sum: '$lines.quantity' },
        totalRevenue: {
          $sum: {
            $multiply: [{ $add: ['$lines.priceSnapshot', '$modifiersExtra'] }, '$lines.quantity'],
          },
        },
      },
    },
    { $sort: { totalQuantity: -1, totalRevenue: -1 } },
    { $limit: limit },
    {
      $project: {
        _id: 0,
        menuItemId: '$_id',
        name: 1,
        totalQuantity: 1,
        totalRevenue: 1,
      },
    },
  ]);

  return { items };
}

/**
 * Stretch: Calculate average kitchen prep time (minutes) from 'new' to 'ready' in MongoDB.
 */
async function getKitchenTimesReport({ from, to }) {
  const match = { status: { $ne: 'cancelled' } };
  const dateFilter = buildDateFilter(from, to);
  if (dateFilter) match.createdAt = dateFilter;

  const [stats] = await Ticket.aggregate([
    { $match: match },
    { $unwind: '$lines' },
    {
      $project: {
        ticketCreatedAt: '$createdAt',
        newEntry: {
          $first: {
            $filter: {
              input: '$lines.lineHistory',
              as: 'h',
              cond: { $eq: ['$$h.status', 'new'] },
            },
          },
        },
        readyEntry: {
          $first: {
            $filter: {
              input: '$lines.lineHistory',
              as: 'h',
              cond: { $eq: ['$$h.status', 'ready'] },
            },
          },
        },
      },
    },
    { $match: { readyEntry: { $ne: null } } },
    {
      $project: {
        diffMs: {
          $subtract: [
            '$readyEntry.at',
            { $ifNull: ['$newEntry.at', '$ticketCreatedAt'] },
          ],
        },
      },
    },
    { $match: { diffMs: { $gte: 0 } } },
    {
      $group: {
        _id: null,
        completedLines: { $sum: 1 },
        avgMs: { $avg: '$diffMs' },
      },
    },
  ]);

  const completedLines = stats?.completedLines || 0;
  const avgPrepMins = completedLines > 0 ? Math.round((stats.avgMs / 60000) * 10) / 10 : 0;

  return { completedLines, avgPrepMins };
}

module.exports = {
  getSalesReport,
  getTopItemsReport,
  getKitchenTimesReport,
};
