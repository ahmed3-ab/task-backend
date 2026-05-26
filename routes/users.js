const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const userController = require('../controllers/userController');

const router = express.Router();

/**
 * @swagger
 * /users:
 *   post:
 *     summary: Create an employee (Worker/Manager)
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', authenticate, authorize('owner'), [
  body('name').notEmpty().withMessage('Name is required'),
  body('email').isEmail().withMessage('Valid email is required'),
  body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters'),
  body('role').isIn(['manager', 'worker']).withMessage('Role must be manager or worker')
], validate, userController.createEmployee);

/**
 * @swagger
 * /users:
 *   get:
 *     summary: Get all employees
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', authenticate, authorize('owner'), userController.getEmployees);

/**
 * @swagger
 * /users/workers/list:
 *   get:
 *     summary: Get a lightweight list of active workers
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 */
router.get('/workers/list', authenticate, authorize('owner', 'manager'), userController.getWorkersList);

/**
 * @swagger
 * /users/{id}:
 *   get:
 *     summary: Get employee by ID
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.get('/:id', authenticate, authorize('owner'), userController.getEmployeeById);

/**
 * @swagger
 * /users/{id}:
 *   put:
 *     summary: Update employee details
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.put('/:id', authenticate, authorize('owner'), [
  body('email').optional().isEmail().withMessage('Valid email is required'),
  body('password').optional().isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
], validate, userController.updateEmployee);

/**
 * @swagger
 * /users/{id}/status:
 *   patch:
 *     summary: Update employee active status
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.patch('/:id/status', authenticate, authorize('owner'), [
  body('is_active').isBoolean().withMessage('is_active must be boolean')
], validate, userController.updateEmployeeStatus);

/**
 * @swagger
 * /users/{id}:
 *   delete:
 *     summary: Delete employee
 *     tags: [Users]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.delete('/:id', authenticate, authorize('owner'), userController.deleteEmployee);

module.exports = router;
