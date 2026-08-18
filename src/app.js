'use strict';

const express = require('express');
const helmet = require('helmet');
const rateLimit = require('express-rate-limit');

const tasksRouter  = require('./routes/tasks.routes');
const errorHandler = require('./middleware/errorHandler');

const app = express();

// ── 1. Security: set safe HTTP response headers ───────────────────────────────
app.use(helmet());

// ── 2. Security: limit repeated requests to all /api/* routes ────────────────
// Disabled in the test environment: the suite runs many requests against the
// same in-process app instance and would exhaust the limit, causing 429s that
// mask real failures. Rate limiting is an infrastructure concern — testing it
// requires a dedicated integration environment, not a unit/integration test file.
if (process.env.NODE_ENV !== 'test') {
  const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    limit: 100,               // max 100 requests per window per IP (v8 uses `limit`, not `max`)
    standardHeaders: 'draft-8',
    legacyHeaders: false,
    message: { status: 'error', message: 'Too many requests, please try again later.' },
  });
  app.use('/api', limiter);
}

// ── 3. Body parsing: parse incoming JSON request bodies ──────────────────────
app.use(express.json());

// ── 4. Routes ────────────────────────────────────────────────────────────────

// Health check — verifies the server is up without touching task logic.
app.get('/', (req, res) => {
  res.status(200).json({
    status: 'ok',
    message: 'Task Manager API is running.',
    version: '1.0.0',
  });
});

// Task resource routes — mounted at /api/v1/tasks
app.use('/api/v1/tasks', tasksRouter);

// ── 5. 404 fallback: catches any request that didn't match a route ────────────
app.use((req, res) => {
  res.status(404).json({
    status: 'error',
    message: `Cannot ${req.method} ${req.originalUrl}`,
  });
});

// ── 6. Global error handler — must be registered last ────────────────────────
// Express routes errors here when a route/middleware calls next(err),
// or when an async route handler throws (Express 5 automatic propagation).
app.use(errorHandler);

module.exports = app;
