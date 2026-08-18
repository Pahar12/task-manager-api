'use strict';

const { Router } = require('express');
const controller = require('../controllers/tasks.controller');
const { validateCreateTask, validateUpdateTask } = require('../middleware/validate');

/**
 * tasks.routes.js — URL and HTTP method declarations for the tasks resource.
 *
 * Responsibilities (ONLY these):
 *   - Map HTTP verbs + paths to (validation middleware, controller) pairs.
 *
 * This router is mounted at /api/v1/tasks in app.js, so the paths here
 * are relative — "/" maps to "/api/v1/tasks", "/:id" to "/api/v1/tasks/:id".
 *
 * Middleware order per route:
 *   validation middleware → controller
 * The controller never sees an invalid request body.
 */

const router = Router();

// GET  /api/v1/tasks
router.get('/', controller.getAllTasks);

// POST /api/v1/tasks
router.post('/', validateCreateTask, controller.createTask);

// GET  /api/v1/tasks/:id
router.get('/:id', controller.getTaskById);

// PATCH /api/v1/tasks/:id
router.patch('/:id', validateUpdateTask, controller.updateTask);

// DELETE /api/v1/tasks/:id
router.delete('/:id', controller.deleteTask);

module.exports = router;
