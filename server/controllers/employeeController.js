const mongoose = require('mongoose');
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

// PUT /api/employees/:id — update an existing employee
const updateEmployee = async (req, res, next) => {
  if (handleValidation(req, res)) return;

  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid employee id' });
  }

  try {
    const { name, department, role, salary, joinDate } = req.body;
    const employee = await Employee.findByIdAndUpdate(
      id,
      { name, department, role, salary, joinDate },
      { new: true, runValidators: true }
    );

    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.status(200).json(employee);
  } catch (error) {
    next(error);
  }
};

// DELETE /api/employees/:id — remove an employee
const deleteEmployee = async (req, res, next) => {
  const { id } = req.params;
  if (!mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: 'Invalid employee id' });
  }

  try {
    const employee = await Employee.findByIdAndDelete(id);
    if (!employee) {
      return res.status(404).json({ message: 'Employee not found' });
    }
    res.status(200).json({ message: 'Employee deleted', id });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
};
