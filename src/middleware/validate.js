'use strict';

/**
 * validate.js — input validation middleware factory.
 *
 * Responsibilities (ONLY these):
 *   - Check that incoming request bodies meet the shape required by each route.
 *   - Collect ALL validation errors and return them in a single 400 response.
 *   - Stop the request before it reaches a controller or service.
 *
 * This module does NOT use Express, Joi, Zod, or any external schema library.
 * Plain JavaScript is intentional — understanding what validation actually does
 * before reaching for a library is an important learning goal.
 *
 * Design: each exported value is a middleware function (req, res, next).
 * Shared helper functions keep the rule checks DRY across POST and PATCH.
 */

// ── Allowed values ────────────────────────────────────────────────────────────

const VALID_STATUSES   = ['todo', 'in-progress', 'done'];
const VALID_PRIORITIES = ['low', 'medium', 'high'];

// Fields the client is permitted to send. Anything else is rejected.
const ALLOWED_FIELDS = ['title', 'description', 'status', 'priority'];

// ── Field-level rule helpers ──────────────────────────────────────────────────
// Each helper pushes an error object onto `errors` if the rule is violated.
// Returning the trimmed value from validateTitle lets callers use the clean copy.

/**
 * Validate `title`.
 * @param {*}        value   - raw value from req.body
 * @param {boolean}  required - true for POST, false for PATCH
 * @param {Object[]} errors  - accumulator array
 * @returns {string|undefined} trimmed title if present and valid
 */
const validateTitle = (value, required, errors) => {
  if (value === undefined || value === null) {
    if (required) errors.push({ field: 'title', message: 'Title is required' });
    return undefined;
  }
  if (typeof value !== 'string') {
    errors.push({ field: 'title', message: 'Title must be a string' });
    return undefined;
  }
  const trimmed = value.trim();
  if (trimmed.length === 0) {
    errors.push({ field: 'title', message: 'Title must not be empty' });
    return undefined;
  }
  if (trimmed.length > 100) {
    errors.push({ field: 'title', message: 'Title must not exceed 100 characters' });
    return undefined;
  }
  return trimmed;
};

/**
 * Validate `description`.
 * @param {*}        value
 * @param {Object[]} errors
 * @returns {string|undefined} trimmed description if present and valid
 */
const validateDescription = (value, errors) => {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== 'string') {
    errors.push({ field: 'description', message: 'Description must be a string' });
    return undefined;
  }
  if (value.length > 500) {
    errors.push({ field: 'description', message: 'Description must not exceed 500 characters' });
    return undefined;
  }
  return value;
};

/**
 * Validate `status`.
 * @param {*}        value
 * @param {Object[]} errors
 */
const validateStatus = (value, errors) => {
  if (value === undefined || value === null) return;
  if (!VALID_STATUSES.includes(value)) {
    errors.push({
      field: 'status',
      message: `Status must be one of: ${VALID_STATUSES.join(', ')}`,
    });
  }
};

/**
 * Validate `priority`.
 * @param {*}        value
 * @param {Object[]} errors
 */
const validatePriority = (value, errors) => {
  if (value === undefined || value === null) return;
  if (!VALID_PRIORITIES.includes(value)) {
    errors.push({
      field: 'priority',
      message: `Priority must be one of: ${VALID_PRIORITIES.join(', ')}`,
    });
  }
};

/**
 * Reject any keys in the body that are not in ALLOWED_FIELDS.
 * This prevents clients from injecting arbitrary properties (e.g. id, createdAt).
 * @param {Object}   body
 * @param {Object[]} errors
 */
const rejectUnknownFields = (body, errors) => {
  Object.keys(body).forEach((key) => {
    if (!ALLOWED_FIELDS.includes(key)) {
      errors.push({ field: key, message: `Unknown field: "${key}"` });
    }
  });
};

// ── Middleware: validateCreateTask ────────────────────────────────────────────

/**
 * Validates the request body for POST /api/v1/tasks.
 *
 * Rules:
 *   title       — required, string, 1–100 chars (trimmed)
 *   description — optional, string, max 500 chars
 *   status      — optional, one of VALID_STATUSES
 *   priority    — optional, one of VALID_PRIORITIES
 *   unknown keys are rejected
 */
const validateCreateTask = (req, res, next) => {
  const errors = [];
  const body = req.body || {};

  rejectUnknownFields(body, errors);

  // Trim title and write the clean value back so the controller/service
  // receives the sanitised version without needing to trim again.
  const trimmedTitle = validateTitle(body.title, true, errors);
  if (trimmedTitle !== undefined) req.body.title = trimmedTitle;

  const trimmedDesc = validateDescription(body.description, errors);
  if (trimmedDesc !== undefined) req.body.description = trimmedDesc;

  validateStatus(body.status, errors);
  validatePriority(body.priority, errors);

  if (errors.length > 0) {
    return res.status(400).json({ status: 'fail', errors });
  }

  next();
};

// ── Middleware: validateUpdateTask ────────────────────────────────────────────

/**
 * Validates the request body for PATCH /api/v1/tasks/:id.
 *
 * Rules:
 *   body must not be empty (sending {} accomplishes nothing)
 *   title       — optional, but if provided: string, 1–100 chars (trimmed)
 *   description — optional, string, max 500 chars
 *   status      — optional, one of VALID_STATUSES
 *   priority    — optional, one of VALID_PRIORITIES
 *   unknown keys are rejected
 */
const validateUpdateTask = (req, res, next) => {
  const errors = [];
  const body = req.body || {};

  // An empty body is a client mistake — no fields means nothing to update.
  if (Object.keys(body).length === 0) {
    return res.status(400).json({
      status: 'fail',
      errors: [{ field: 'body', message: 'Request body must not be empty' }],
    });
  }

  rejectUnknownFields(body, errors);

  // title is NOT required for PATCH, but if present it must be valid.
  if (body.title !== undefined) {
    const trimmedTitle = validateTitle(body.title, false, errors);
    if (trimmedTitle !== undefined) req.body.title = trimmedTitle;
  }

  if (body.description !== undefined) {
    const trimmedDesc = validateDescription(body.description, errors);
    if (trimmedDesc !== undefined) req.body.description = trimmedDesc;
  }

  validateStatus(body.status, errors);
  validatePriority(body.priority, errors);

  if (errors.length > 0) {
    return res.status(400).json({ status: 'fail', errors });
  }

  next();
};

module.exports = { validateCreateTask, validateUpdateTask };
