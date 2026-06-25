const Employee = require('../models/Employee');

// GET /api/employees — list all employees (newest first)
const getEmployees = async (req, res, next) => {
  try {
    const employees = await Employee.find().sort({ createdAt: -1 });
    res.status(200).json(employees);
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getEmployees,
};
