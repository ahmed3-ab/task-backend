const express = require('express');
const { authenticate, authorize } = require('../middleware/auth');
const reportController = require('../controllers/reportController');

const router = express.Router();

/**
 * @swagger
 * /reports/overview:
 *   get:
 *     summary: Get reporting overview
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 */
router.get('/overview', authenticate, authorize('owner'), reportController.getOverview);

/**
 * @swagger
 * /reports/by-worker:
 *   get:
 *     summary: Get worker statistics
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 */
router.get('/by-worker', authenticate, authorize('owner'), reportController.getWorkerStats);

/**
 * @swagger
 * /reports/by-manager:
 *   get:
 *     summary: Get manager statistics
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 */
router.get('/by-manager', authenticate, authorize('owner'), reportController.getManagerStats);

/**
 * @swagger
 * /reports/tasks-timeline:
 *   get:
 *     summary: Get timeline of tasks
 *     tags: [Reports]
 *     security:
 *       - bearerAuth: []
 */
router.get('/tasks-timeline', authenticate, authorize('owner'), reportController.getTasksTimeline);

module.exports = router;
