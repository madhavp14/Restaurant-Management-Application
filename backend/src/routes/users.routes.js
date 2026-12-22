// Manager-only user management routes mounted at /api/users.
const express = require('express');
const usersController = require('../controllers/users.controller');
const { auth, authorize } = require('../middleware/auth');
const validate = require('../middleware/validate');
const { createUserSchema, updateUserSchema } = require('../validators/auth.validator');

const router = express.Router();

// Protect every route in this router: must be authenticated AND have role 'manager'.
router.use(auth, authorize('manager'));

router.get('/', usersController.list);
router.post('/', validate(createUserSchema), usersController.create);
router.patch('/:id', validate(updateUserSchema), usersController.update);

module.exports = router;

