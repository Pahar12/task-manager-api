'use strict';

/**
 * errorHandler.js — global Express error-handling middleware.
 *
 * Must be registered LAST in app.js (after all routes) so Express routes
 * errors here when next(err) is called, or when an async route throws.
 *
 * Express identifies error-handling middleware by its 4-argument signature:
 * (err, req, res, next) — all four parameters are required.
 *
 * Two categories of errors:
 *
 *   Operational (err.isOperational === true):
 *     Created intentionally via `throw new AppError(...)` in the service layer.
 *     Safe to expose the message and statusCode to the client.
 *
 *   Unexpected / programming errors (err.isOperational !== true):
 *     Bugs, uncaught exceptions, third-party library failures.
 *     Never expose implementation details. Return a generic 500.
 */

// eslint-disable-next-line no-unused-vars
const errorHandler = (err, req, res, next) => {
  // Log the full error in development so the developer can see what went wrong.
  // Suppressed in test mode — intentional 404s and 400s are expected and their
  // console output obscures Jest's test result output without adding any value.
  if (process.env.NODE_ENV === 'development') {
    console.error('[errorHandler]', err);
  }

  // ── Operational errors: safe to describe to the client ──────────────────────
  if (err.isOperational) {
    // 4xx status codes use "fail" (client's fault)
    // 5xx status codes use "error" (server's fault) — unlikely for operational,
    // but covered for completeness.
    const status = err.statusCode < 500 ? 'fail' : 'error';

    return res.status(err.statusCode).json({
      status,
      message: err.message,
    });
  }

  // ── Unexpected / programming errors: hide details from client ───────────────
  // In production, we log to stderr so the issue can be monitored.
  if (process.env.NODE_ENV === 'production') {
    console.error('[errorHandler] Unexpected error:', err);
  }

  return res.status(500).json({
    status: 'error',
    message: 'Internal server error',
  });
};

module.exports = errorHandler;
