'use strict';

const store = require('../store/tasks.store');
const AppError = require('../utils/AppError');

/**
 * tasks.service.js — business-logic layer.
 *
 * Responsibilities (ONLY these):
 *   - Enforce business rules (e.g. a task must exist before it can be updated).
 *   - Coordinate with the store to read and write data.
 *   - Throw AppError for domain-level failures (not found, etc.).
 *
 * This module knows nothing about HTTP, Express, req, or res.
 * It speaks in plain JavaScript objects and throws plain errors.
 * The controller layer (added in Phase 3) translates those into HTTP responses.
 */

/**
 * Create a new task.
 *
 * The store handles ID generation and timestamps.
 * The service simply passes the caller-supplied fields through.
 *
 * @param {Object} fields
 * @param {string}  fields.title          - Required: task title (1–100 chars, enforced in validation middleware Phase 3).
 * @param {string}  [fields.description]  - Optional: task description.
 * @param {string}  [fields.status]       - Optional: "todo" | "in-progress" | "done". Defaults to "todo".
 * @param {string}  [fields.priority]     - Optional: "low" | "medium" | "high". Defaults to "medium".
 * @returns {Object} the created task
 */
const createTask = (fields) => {
  const task = store.insert({
    title:       fields.title,
    description: fields.description,
    status:      fields.status,
    priority:    fields.priority,
  });

  return task;
};

/**
 * Retrieve tasks, with optional filtering.
 *
 * Filtering belongs in the service (not the controller, not the store) because
 * it is a business-level concern: "which tasks are relevant?" The store's job
 * is raw persistence; the controller's job is HTTP translation. Deciding which
 * subset of tasks to return based on domain fields is business logic.
 *
 * Behaviour for unsupported/unknown filter keys: the controller only passes
 * `status` and `priority` from req.query, so unknown query params are simply
 * never forwarded here. The service only acts on the filters it understands and
 * ignores undefined ones — unrecognised client query params have no effect
 * rather than causing an error, keeping the API permissive for future additions
 * like ?sort= without requiring a version bump.
 *
 * @param {Object}  [filters={}]
 * @param {string}  [filters.status]   - "todo" | "in-progress" | "done"
 * @param {string}  [filters.priority] - "low" | "medium" | "high"
 * @returns {Object[]}
 */
const getAllTasks = (filters = {}) => {
  let tasks = store.getAll();

  if (filters.status !== undefined) {
    tasks = tasks.filter((t) => t.status === filters.status);
  }

  if (filters.priority !== undefined) {
    tasks = tasks.filter((t) => t.priority === filters.priority);
  }

  return tasks;
};

/**
 * Retrieve a single task by its ID.
 * Throws a 404 AppError when the task does not exist.
 *
 * @param {string} id
 * @returns {Object}
 * @throws {AppError} 404 — task not found
 */
const getTaskById = (id) => {
  const task = store.getById(id);

  if (!task) {
    throw new AppError(`Task with id "${id}" not found.`, 404);
  }

  return task;
};

/**
 * Apply a partial update to an existing task.
 * Throws a 404 AppError when the task does not exist.
 *
 * Only the following fields are applied: title, description, status, priority.
 * id, createdAt, and updatedAt cannot be changed by callers — the store
 * enforces this.
 *
 * @param {string} id
 * @param {Object} updates
 * @returns {Object} the updated task
 * @throws {AppError} 404 — task not found
 */
const updateTask = (id, updates) => {
  // Guard: confirm the task exists before attempting an update.
  // getTaskById throws 404 if it does not — no need to duplicate that check.
  getTaskById(id);

  // Build a patch object containing only the fields the caller explicitly
  // provided. Spreading undefined values would silently erase existing data.
  const patch = {};
  if (updates.title       !== undefined) patch.title       = updates.title;
  if (updates.description !== undefined) patch.description = updates.description;
  if (updates.status      !== undefined) patch.status      = updates.status;
  if (updates.priority    !== undefined) patch.priority    = updates.priority;

  const updatedTask = store.update(id, patch);

  return updatedTask;
};

/**
 * Delete a task by ID.
 * Throws a 404 AppError when the task does not exist.
 *
 * Returns nothing on success (the controller will respond with 204 No Content).
 *
 * @param {string} id
 * @returns {void}
 * @throws {AppError} 404 — task not found
 */
const deleteTask = (id) => {
  // Guard: confirm the task exists before attempting deletion.
  getTaskById(id);

  store.remove(id);
};

module.exports = { createTask, getAllTasks, getTaskById, updateTask, deleteTask };
