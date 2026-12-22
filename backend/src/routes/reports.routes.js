const express = require('express');
const reportsController = require('../controllers/reports.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { dateRangeQuerySchema, topItemsQuerySchema } = require('../validators/reports.validator');

const router = express.Router();

router.use(auth, authorize('manager'));

router.get('/sales', validate(dateRangeQuerySchema, 'query'), reportsController.sales);
router.get('/top-items', validate(topItemsQuerySchema, 'query'), reportsController.topItems);
router.get('/kitchen-times', validate(dateRangeQuerySchema, 'query'), reportsController.kitchenTimes);

module.exports = router;
