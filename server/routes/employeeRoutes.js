const express = require('express');
const { body } = require('express-validator');
const {
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
} = require('../controllers/employeeController');

const router = express.Router();

// Shared validation rules for create/update.
const employeeValidators = [
  body('name')
    .trim()
    .notEmpty()
    .withMessage('Name is required'),
  body('department')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 100 })
    .withMessage('Department must be 100 characters or fewer'),
  body('role')
    .optional({ values: 'falsy' })
    .trim()
    .isLength({ max: 100 })
    .withMessage('Role must be 100 characters or fewer'),
  body('salary')
    .optional({ values: 'falsy' })
    .isFloat({ min: 0 })
    .withMessage('Salary must be a non-negative number'),
  body('joinDate')
    .optional({ values: 'falsy' })
    .isISO8601()
    .withMessage('Join date must be a valid date'),
];

router.get('/', getEmployees);
router.post('/', employeeValidators, createEmployee);
router.put('/:id', employeeValidators, updateEmployee);
router.delete('/:id', deleteEmployee);

module.exports = router;
