const express = require('express');
const paymentsController = require('../controllers/payments.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { recordPaymentSchema, listPaymentsQuerySchema } = require('../validators/payments.validator');

const router = express.Router();

router.use(auth, authorize('waiter', 'manager'));

router.get('/', validate(listPaymentsQuerySchema, 'query'), paymentsController.listPayments);
router.post('/', validate(recordPaymentSchema), paymentsController.recordPayment);

module.exports = router;
