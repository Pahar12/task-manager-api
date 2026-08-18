'use strict';

const { randomUUID } = require('crypto');

/**
 * tasks.store.js — in-memory persistence layer.
 *
 * Responsibilities (ONLY these):
 *   - Hold the task array in memory.
 *   - Generate unique IDs.
 *   - Perform raw CRUD operations on that array.
 *
 * This module knows nothing about HTTP, Express, or business rules.
 * It does not validate input or throw AppError — that is the service's job.
 */

// The single source of truth for all tasks while the server is running.
// Replaced by a real database in a future phase.
let tasks = [];

/**
 * Return a shallow copy of all tasks so callers cannot mutate the store array.
 * @returns {Object[]}
 */
const getAll = () => [...tasks];

/**
 * Find and return a single task by its ID.
 * Returns undefined if no task with that ID exists.
 * @param {string} id
 * @returns {Object|undefined}
 */
const getById = (id) => tasks.find((task) => task.id === id);

/**
 * Insert a new task into the store.
 * The caller is responsible for providing a fully-formed task object.
 * @param {Object} taskData
 * @returns {Object} the inserted task
 */
const insert = (taskData) => {
  const now = new Date().toISOString();

  const task = {
    id:          randomUUID(), // Node 18+ built-in — no external package needed
    title:       taskData.title,
    description: taskData.description ?? '',
    status:      taskData.status    ?? 'todo',
    priority:    taskData.priority  ?? 'medium',
    createdAt:   now,
    updatedAt:   now,
  };

  tasks.push(task);
  return task;
};

/**
 * Apply a partial update to an existing task.
 * Returns the updated task, or undefined if no task with that ID was found.
 * @param {string} id
 * @param {Object} updates  - Only the fields to change (title, description, status, priority).
 * @returns {Object|undefined}
 */
const update = (id, updates) => {
  const index = tasks.findIndex((task) => task.id === id);
  if (index === -1) return undefined;

  tasks[index] = {
    ...tasks[index],
    ...updates,
    id:        tasks[index].id,        // id is immutable
    createdAt: tasks[index].createdAt, // createdAt is immutable
    updatedAt: new Date().toISOString(),
  };

  return tasks[index];
};

/**
 * Remove a task from the store by ID.
 * Returns true if the task existed and was removed, false otherwise.
 * @param {string} id
 * @returns {boolean}
 */
const remove = (id) => {
  const before = tasks.length;
  tasks = tasks.filter((task) => task.id !== id);
  return tasks.length < before;
};

/**
 * Reset the store to an empty state.
 * Used in tests to ensure a clean slate between test cases.
 * Not called by application code.
 */
const reset = () => {
  tasks = [];
};

module.exports = { getAll, getById, insert, update, remove, reset };
