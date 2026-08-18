'use strict';

/**
 * AppError — operational application errors.
 *
 * Extend this class for errors that are expected and meaningful to the client
 * (e.g. "Task not found", "Invalid input"). Distinguish them from programming
 * bugs by checking `error.isOperational` in the global error handler.
 *
 * @param {string} message   - Human-readable description of the error.
 * @param {number} statusCode - HTTP status code that matches this error (e.g. 404, 400).
 */
class AppError extends Error {
  constructor(message, statusCode) {
    super(message); // sets this.message and captures the stack trace

    this.statusCode = statusCode;

    // true  → we created this deliberately; safe to send message to client
    // false → unexpected bug; the global handler returns a generic 500 instead
    this.isOperational = true;

    // Capture a clean V8 stack trace that excludes this constructor frame itself
    Error.captureStackTrace(this, this.constructor);
  }
}

module.exports = AppError;
