const { validationResult } = require('express-validator');
const Employee = require('../models/Employee');

/**
 * Collect express-validator errors into a 400 response.
 * Returns true if a response was sent (validation failed).
 */
const handleValidation = (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    res.status(400).json({
      message: 'Validation failed',
      errors: errors.array().map((e) => ({ field: e.path, message: e.msg })),
    });
    return true;
  }
  return false;
};

// GET /api/employees — list all employees (newest first)
const getEmployees = async (req, res, next) => {
  try {
    const employees = await Employee.find().sort({ createdAt: -1 });
    res.status(200).json(employees);
  } catch (error) {
    next(error);
  }
};

// POST /api/employees — create a new employee
const createEmployee = async (req, res, next) => {
  if (handleValidation(req, res)) return;

  try {
    const { name, department, role, salary, joinDate } = req.body;
    const employee = await Employee.create({ name, department, role, salary, joinDate });
    res.status(201).json(employee);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getEmployees,
  createEmployee,
};
