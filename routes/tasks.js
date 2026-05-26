const express = require('express');
const { body } = require('express-validator');
const { validate } = require('../middleware/validate');
const { authenticate, authorize } = require('../middleware/auth');
const upload = require('../middleware/upload');
const taskController = require('../controllers/taskController');

const router = express.Router();

/**
 * @swagger
 * /tasks:
 *   post:
 *     summary: Create a new task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/', authenticate, authorize('manager'), [
  body('title').notEmpty().withMessage('Title is required'),
  body('assigned_to').isInt().withMessage('assigned_to must be an integer ID'),
  body('priority').optional().isIn(['low', 'medium', 'high']).withMessage('Invalid priority')
], validate, taskController.createTask);

/**
 * @swagger
 * /tasks:
 *   get:
 *     summary: Get tasks list (with pagination)
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.get('/', authenticate, taskController.getTasks);

/**
 * @swagger
 * /tasks/{id}:
 *   get:
 *     summary: Get task details by ID
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.get('/:id', authenticate, taskController.getTaskById);

/**
 * @swagger
 * /tasks/{id}:
 *   put:
 *     summary: Update a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.put('/:id', authenticate, authorize('manager'), taskController.updateTask);

/**
 * @swagger
 * /tasks/{id}:
 *   delete:
 *     summary: Delete a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 *     parameters:
 *       - in: path
 *         name: id
 *         required: true
 *         schema:
 *           type: string
 */
router.delete('/:id', authenticate, authorize('manager'), taskController.deleteTask);

/**
 * @swagger
 * /tasks/{id}/accept:
 *   post:
 *     summary: Worker accepts a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/accept', authenticate, authorize('worker'), taskController.acceptTask);

/**
 * @swagger
 * /tasks/{id}/deny:
 *   post:
 *     summary: Worker denies a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/deny', authenticate, authorize('worker'), taskController.denyTask);

/**
 * @swagger
 * /tasks/{id}/start:
 *   post:
 *     summary: Worker starts a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/start', authenticate, authorize('worker'), taskController.startTask);

/**
 * @swagger
 * /tasks/{id}/submit:
 *   post:
 *     summary: Worker submits a deliverable
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/submit', authenticate, authorize('worker'), upload.single('file'), taskController.submitTask);

/**
 * @swagger
 * /tasks/{id}/approve:
 *   post:
 *     summary: Manager approves a submission
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/approve', authenticate, authorize('manager'), taskController.approveTask);

/**
 * @swagger
 * /tasks/{id}/reject:
 *   post:
 *     summary: Manager rejects a submission
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/reject', authenticate, authorize('manager'), taskController.rejectTask);

/**
 * @swagger
 * /tasks/{id}/grade:
 *   post:
 *     summary: Manager grades a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/grade', authenticate, authorize('manager'), [
  body('grade').isInt({ min: 1, max: 10 }).withMessage('Grade must be between 1 and 10')
], validate, taskController.gradeTask);

/**
 * @swagger
 * /tasks/{id}/comments:
 *   post:
 *     summary: Add a comment to a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.post('/:id/comments', authenticate, [
  body('comment').notEmpty().withMessage('Comment text is required')
], validate, taskController.addComment);

/**
 * @swagger
 * /tasks/{id}/comments:
 *   get:
 *     summary: Get comments for a task
 *     tags: [Tasks]
 *     security:
 *       - bearerAuth: []
 */
router.get('/:id/comments', authenticate, taskController.getComments);

module.exports = router;
