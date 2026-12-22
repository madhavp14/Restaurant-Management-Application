const express = require('express');
const billsController = require('../controllers/bills.controller');
const paymentsController = require('../controllers/payments.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { idParamSchema, createBillSchema, splitBillSchema } = require('../validators/bills.validator');
const { recordPaymentSchema } = require('../validators/payments.validator');

const router = express.Router();

router.use(auth, authorize('waiter', 'manager'));

router.get('/', billsController.listBills);
router.post('/', validate(createBillSchema), billsController.createBill);
router.post('/tickets/:id/bill', validate(idParamSchema, 'params'), validate(createBillSchema), billsController.createBill);

router.get('/:id', validate(idParamSchema, 'params'), billsController.getBill);
router.post('/:id/split', validate(idParamSchema, 'params'), validate(splitBillSchema), billsController.splitBill);
router.post('/:id/payments', validate(idParamSchema, 'params'), validate(recordPaymentSchema), paymentsController.recordPayment);

module.exports = router;
