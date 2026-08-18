'use strict';

const tasksService = require('../services/tasks.service');

/**
 * tasks.controller.js — HTTP translation layer.
 *
 * Responsibilities (ONLY these):
 *   - Read data from req (params, body, query).
 *   - Call the appropriate service function.
 *   - Send the HTTP response.
 *
 * Controllers must NOT contain:
 *   - Business rules (those live in the service).
 *   - Validation logic (that lives in validate.js middleware).
 *   - Data access (that lives in the store).
 *   - try/catch wrappers — Express 5 automatically forwards thrown errors
 *     from async functions to the global errorHandler middleware.
 */

/**
 * POST /api/v1/tasks
 * Creates a new task.
 * Responds 201 with the created task.
 */
const createTask = async (req, res) => {
  const task = tasksService.createTask(req.body);
  res.status(201).json({ status: 'success', data: task });
};

/**
 * GET /api/v1/tasks
 * Returns all tasks, optionally filtered by status and/or priority.
 * Query params: ?status=todo|in-progress|done  ?priority=low|medium|high
 * Responds 200 with an array (may be empty).
 */
const getAllTasks = async (req, res) => {
  const { status, priority } = req.query;
  const tasks = tasksService.getAllTasks({ status, priority });
  res.status(200).json({ status: 'success', data: tasks });
};

/**
 * GET /api/v1/tasks/:id
 * Returns a single task by ID.
 * Responds 200, or 404 via AppError if not found.
 */
const getTaskById = async (req, res) => {
  const task = tasksService.getTaskById(req.params.id);
  res.status(200).json({ status: 'success', data: task });
};

/**
 * PATCH /api/v1/tasks/:id
 * Partially updates a task.
 * Responds 200 with the updated task, or 404 via AppError if not found.
 */
const updateTask = async (req, res) => {
  const task = tasksService.updateTask(req.params.id, req.body);
  res.status(200).json({ status: 'success', data: task });
};

/**
 * DELETE /api/v1/tasks/:id
 * Deletes a task.
 * Responds 204 (no body), or 404 via AppError if not found.
 */
const deleteTask = async (req, res) => {
  tasksService.deleteTask(req.params.id);
  res.status(204).send();
};

module.exports = { createTask, getAllTasks, getTaskById, updateTask, deleteTask };
