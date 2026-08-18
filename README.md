# Task Manager REST API

A practice project built with **Node.js** and **Express 5** as part of learning IBM Bob and AI-assisted development workflows.

---

## Project Purpose

Build a small Task Manager REST API following a layered architecture (Router → Controller → Service → Store).  
The goal is to learn how to use an AI coding agent incrementally — planning first, then implementing one phase at a time — rather than generating an entire application in one shot.

---

## Current Phase

**Phase 1 — Project Scaffolding** ✅

- Express 5 application configured with security middleware (`helmet`, `express-rate-limit`)
- Entry point (`server.js`) reads `PORT` from environment variables via `dotenv`
- Basic health-check route at `GET /`
- Project structure ready for Phase 2 (REST API implementation)

---

## Tech Stack

| Layer | Choice | Reason |
|---|---|---|
| Runtime | Node.js ≥ 18 | Required by Express 5 and Helmet 8 |
| Framework | Express 5 | Stable `latest` since Oct 2024; async errors propagate automatically |
| Security headers | Helmet 8 | One-line hardening of HTTP response headers |
| Rate limiting | express-rate-limit 8 | Prevents abuse on all `/api/*` routes |
| Environment config | dotenv 17 | Keeps secrets out of source code |
| Test runner | Jest 29 | Zero-config CJS support; stable ecosystem |
| HTTP test client | Supertest 7 | Tests full HTTP stack without starting a real port |
| Dev server | Nodemon 3 | Auto-restarts on file changes during development |

---

## Prerequisites

- **Node.js** v18 or higher ([nodejs.org](https://nodejs.org))
- **npm** v9 or higher (bundled with Node.js)

Verify your versions:

```bash
node --version   # should be >= 18.0.0
npm --version    # should be >= 9.0.0
```

---

## Installation

```bash
# 1. Clone the repository
git clone <your-repo-url>
cd bob-practice

# 2. Install dependencies
npm install

# 3. Set up environment variables
cp .env.example .env
# Edit .env if you want a different PORT (default is 3000)
```

---

## Running the Development Server

```bash
npm run dev
```

The server starts with `nodemon`, which automatically restarts whenever you save a file.

You should see:

```
[server] Task Manager API listening on http://localhost:3000
[server] Environment: development
```

Verify the health check:

```bash
curl http://localhost:3000/
# → { "status": "ok", "message": "Task Manager API is running.", "version": "1.0.0" }
```

---

## Running Tests

```bash
npm test
```

Jest runs all files matching `**/*.test.js` serially (`--runInBand`) because later tests will share an in-memory store.

---

## Project Structure

```
bob-practice/
├── src/
│   ├── app.js          # Express app: middleware + routes (no port binding)
│   └── server.js       # Entry point: loads .env, binds PORT
├── tests/              # Integration tests (added in Phase 3)
├── .env.example        # Template for environment variables
├── .gitignore
├── package.json
└── README.md
```

---

## Planned Phases

| Phase | Scope | Status |
|---|---|---|
| 1 | Project scaffolding | ✅ Done |
| 2 | REST API — CRUD endpoints + in-memory store | ⏳ Pending |
| 3 | Input validation + error handling middleware | ⏳ Pending |
| 4 | Integration tests | ⏳ Pending |

---

## License

ISC
