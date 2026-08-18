'use strict';

/**
 * tasks.test.js — integration tests for the Task Manager REST API.
 *
 * Strategy:
 *   - Import the Express `app` directly (no server.listen() needed).
 *   - Supertest wraps `app` and makes real HTTP requests through the full
 *     middleware stack: helmet → rateLimit → json → routes → errorHandler.
 *   - The in-memory store is reset before every test so each test is fully
 *     independent and the suite produces identical results in any order.
 */

const request = require('supertest');
const app     = require('../src/app');
const store   = require('../src/store/tasks.store');

// ── Shared helpers ────────────────────────────────────────────────────────────

/** POST a valid task and return the parsed response body. */
const createTask = (overrides = {}) =>
  request(app)
    .post('/api/v1/tasks')
    .set('Content-Type', 'application/json')
    .send({ title: 'Default title', ...overrides });

// ── Test isolation ────────────────────────────────────────────────────────────

beforeEach(() => {
  store.reset();
});

// ═════════════════════════════════════════════════════════════════════════════
// 1. Health check
// ═════════════════════════════════════════════════════════════════════════════

describe('GET / — health check', () => {
  it('returns 200 with status "ok"', async () => {
    const res = await request(app).get('/');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('ok');
    expect(res.body.message).toBeDefined();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 2. POST /api/v1/tasks — create task (happy path)
// ═════════════════════════════════════════════════════════════════════════════

describe('POST /api/v1/tasks — create task', () => {
  it('creates a task and returns 201 with correct shape', async () => {
    const res = await createTask({
      title: 'Learn Jest',
      description: 'Write integration tests',
      priority: 'high',
    });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('success');
    expect(res.body.data).toBeDefined();

    const task = res.body.data;
    expect(task.id).toBeDefined();
    expect(task.title).toBe('Learn Jest');
    expect(task.description).toBe('Write integration tests');
    expect(task.priority).toBe('high');
    expect(task.status).toBe('todo');       // default
    expect(task.createdAt).toBeDefined();
    expect(task.updatedAt).toBeDefined();
  });

  it('generated id is a valid UUID v4', async () => {
    const res = await createTask({ title: 'UUID test' });
    const uuidRegex =
      /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
    expect(res.body.data.id).toMatch(uuidRegex);
  });

  it('trims whitespace from title', async () => {
    const res = await createTask({ title: '  Trimmed title  ' });
    expect(res.status).toBe(201);
    expect(res.body.data.title).toBe('Trimmed title');
  });

  it('defaults description to empty string when omitted', async () => {
    const res = await createTask({ title: 'No description' });
    expect(res.status).toBe(201);
    expect(res.body.data.description).toBe('');
  });

  it('defaults status to "todo"', async () => {
    const res = await createTask({ title: 'Status default' });
    expect(res.body.data.status).toBe('todo');
  });

  it('defaults priority to "medium"', async () => {
    const res = await createTask({ title: 'Priority default' });
    expect(res.body.data.priority).toBe('medium');
  });

  it('accepts optional status and priority', async () => {
    const res = await createTask({
      title: 'With overrides',
      status: 'in-progress',
      priority: 'low',
    });
    expect(res.status).toBe(201);
    expect(res.body.data.status).toBe('in-progress');
    expect(res.body.data.priority).toBe('low');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 3. POST validation — all invalid cases
// ═════════════════════════════════════════════════════════════════════════════

describe('POST /api/v1/tasks — validation', () => {
  // Helper: asserts 400 + fail + at least one error for the given field
  const expectValidationError = async (body, field) => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set('Content-Type', 'application/json')
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.status).toBe('fail');
    expect(Array.isArray(res.body.errors)).toBe(true);
    expect(res.body.errors.length).toBeGreaterThan(0);
    if (field) {
      const fields = res.body.errors.map((e) => e.field);
      expect(fields).toContain(field);
    }
    // No task should have been created
    const listRes = await request(app).get('/api/v1/tasks');
    expect(listRes.body.data).toHaveLength(0);
  };

  it('rejects missing title', () =>
    expectValidationError({ priority: 'low' }, 'title'));

  it('rejects empty string title', () =>
    expectValidationError({ title: '' }, 'title'));

  it('rejects whitespace-only title', () =>
    expectValidationError({ title: '   ' }, 'title'));

  it('rejects title longer than 100 characters', () =>
    expectValidationError({ title: 'a'.repeat(101) }, 'title'));

  it('rejects non-string title (number)', () =>
    expectValidationError({ title: 42 }, 'title'));

  it('rejects non-string title (boolean)', () =>
    expectValidationError({ title: true }, 'title'));

  it('rejects description longer than 500 characters', () =>
    expectValidationError(
      { title: 'ok', description: 'x'.repeat(501) },
      'description',
    ));

  it('rejects invalid status', () =>
    expectValidationError({ title: 'ok', status: 'DONE' }, 'status'));

  it('rejects invalid priority', () =>
    expectValidationError({ title: 'ok', priority: 'critical' }, 'priority'));

  it('rejects unknown fields', () =>
    expectValidationError({ title: 'ok', hackField: 'bad' }, 'hackField'));

  it('rejects attempt to set id directly', () =>
    expectValidationError({ title: 'ok', id: 'fake-id' }, 'id'));

  it('returns all errors at once for multiple invalid fields', async () => {
    const res = await request(app)
      .post('/api/v1/tasks')
      .set('Content-Type', 'application/json')
      .send({ status: 'WRONG', priority: 'WRONG' }); // also missing title
    expect(res.status).toBe(400);
    expect(res.body.errors.length).toBeGreaterThanOrEqual(3);
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 4. GET /api/v1/tasks — list all tasks
// ═════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/tasks — list all', () => {
  it('returns 200 with empty array when store is empty', async () => {
    const res = await request(app).get('/api/v1/tasks');
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(Array.isArray(res.body.data)).toBe(true);
    expect(res.body.data).toHaveLength(0);
  });

  it('returns all created tasks', async () => {
    await createTask({ title: 'Task A' });
    await createTask({ title: 'Task B' });
    await createTask({ title: 'Task C' });

    const res = await request(app).get('/api/v1/tasks');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(3);
  });

  it('each task in the list has the expected shape', async () => {
    await createTask({ title: 'Shape test' });

    const res = await request(app).get('/api/v1/tasks');
    const task = res.body.data[0];

    expect(task).toHaveProperty('id');
    expect(task).toHaveProperty('title');
    expect(task).toHaveProperty('description');
    expect(task).toHaveProperty('status');
    expect(task).toHaveProperty('priority');
    expect(task).toHaveProperty('createdAt');
    expect(task).toHaveProperty('updatedAt');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 5. GET /api/v1/tasks/:id — get by id
// ═════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/tasks/:id — get by id', () => {
  it('returns 200 with the correct task', async () => {
    const created = (await createTask({ title: 'Find me' })).body.data;

    const res = await request(app).get(`/api/v1/tasks/${created.id}`);
    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.id).toBe(created.id);
    expect(res.body.data.title).toBe('Find me');
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).get('/api/v1/tasks/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('fail');
    expect(res.body.message).toBeDefined();
  });

  it('does not expose stack trace in 404 response', async () => {
    const res = await request(app).get('/api/v1/tasks/no-such-task');
    expect(res.body.stack).toBeUndefined();
    expect(res.body.stackTrace).toBeUndefined();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 6. GET /api/v1/tasks — filtering
// ═════════════════════════════════════════════════════════════════════════════

describe('GET /api/v1/tasks — filtering', () => {
  beforeEach(async () => {
    // Seed a known set of tasks for all filter tests
    await createTask({ title: 'Alpha',   status: 'todo',        priority: 'low'    });
    await createTask({ title: 'Beta',    status: 'in-progress', priority: 'medium' });
    await createTask({ title: 'Gamma',   status: 'done',        priority: 'high'   });
    await createTask({ title: 'Delta',   status: 'done',        priority: 'low'    });
    await createTask({ title: 'Epsilon', status: 'todo',        priority: 'high'   });
  });

  it('?status=done returns only done tasks', async () => {
    const res = await request(app).get('/api/v1/tasks?status=done');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(2);
    res.body.data.forEach((t) => expect(t.status).toBe('done'));
  });

  it('?status=todo returns only todo tasks', async () => {
    const res = await request(app).get('/api/v1/tasks?status=todo');
    expect(res.body.data).toHaveLength(2);
    res.body.data.forEach((t) => expect(t.status).toBe('todo'));
  });

  it('?status=in-progress returns only in-progress tasks', async () => {
    const res = await request(app).get('/api/v1/tasks?status=in-progress');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].status).toBe('in-progress');
  });

  it('?priority=high returns only high-priority tasks', async () => {
    const res = await request(app).get('/api/v1/tasks?priority=high');
    expect(res.body.data).toHaveLength(2);
    res.body.data.forEach((t) => expect(t.priority).toBe('high'));
  });

  it('?priority=low returns only low-priority tasks', async () => {
    const res = await request(app).get('/api/v1/tasks?priority=low');
    expect(res.body.data).toHaveLength(2);
    res.body.data.forEach((t) => expect(t.priority).toBe('low'));
  });

  it('?status=done&priority=high returns tasks matching both', async () => {
    const res = await request(app).get('/api/v1/tasks?status=done&priority=high');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].title).toBe('Gamma');
  });

  it('combined filter with no matches returns empty array', async () => {
    const res = await request(app).get('/api/v1/tasks?status=in-progress&priority=low');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(0);
  });

  it('unknown query param is ignored gracefully', async () => {
    const res = await request(app).get('/api/v1/tasks?foo=bar');
    expect(res.status).toBe(200);
    expect(res.body.data).toHaveLength(5); // all tasks returned, param ignored
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 7. PATCH /api/v1/tasks/:id — partial update (happy path)
// ═════════════════════════════════════════════════════════════════════════════

describe('PATCH /api/v1/tasks/:id — partial update', () => {
  let createdTask;

  beforeEach(async () => {
    const res = await createTask({
      title: 'Original title',
      description: 'Original description',
      status: 'todo',
      priority: 'medium',
    });
    createdTask = res.body.data;
  });

  it('updates status and returns 200', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ status: 'done' });

    expect(res.status).toBe(200);
    expect(res.body.status).toBe('success');
    expect(res.body.data.status).toBe('done');
  });

  it('partial update does not erase other fields', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ status: 'done' });

    const updated = res.body.data;
    expect(updated.title).toBe('Original title');
    expect(updated.description).toBe('Original description');
    expect(updated.priority).toBe('medium');
    expect(updated.id).toBe(createdTask.id);
  });

  it('updatedAt changes after a patch', async () => {
    // Small delay to guarantee a different timestamp
    await new Promise((r) => setTimeout(r, 5));

    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ status: 'in-progress' });

    expect(res.body.data.updatedAt).not.toBe(createdTask.updatedAt);
  });

  it('id does not change after a patch', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ priority: 'high' });

    expect(res.body.data.id).toBe(createdTask.id);
  });

  it('updates title only', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ title: 'New title' });

    expect(res.body.data.title).toBe('New title');
    expect(res.body.data.status).toBe('todo');
    expect(res.body.data.priority).toBe('medium');
  });

  it('updates priority only', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ priority: 'low' });

    expect(res.body.data.priority).toBe('low');
    expect(res.body.data.title).toBe('Original title');
  });

  it('updates description only', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ description: 'New description' });

    expect(res.body.data.description).toBe('New description');
    expect(res.body.data.title).toBe('Original title');
  });

  it('updates multiple fields at once', async () => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${createdTask.id}`)
      .set('Content-Type', 'application/json')
      .send({ title: 'Multi update', status: 'done', priority: 'high' });

    expect(res.body.data.title).toBe('Multi update');
    expect(res.body.data.status).toBe('done');
    expect(res.body.data.priority).toBe('high');
    expect(res.body.data.description).toBe('Original description');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 8. PATCH validation
// ═════════════════════════════════════════════════════════════════════════════

describe('PATCH /api/v1/tasks/:id — validation', () => {
  let taskId;

  beforeEach(async () => {
    const res = await createTask({ title: 'Patch target', priority: 'medium' });
    taskId = res.body.data.id;
  });

  const patchExpect400 = async (id, body) => {
    const res = await request(app)
      .patch(`/api/v1/tasks/${id}`)
      .set('Content-Type', 'application/json')
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.status).toBe('fail');
    return res;
  };

  it('rejects empty body', async () => {
    const res = await patchExpect400(taskId, {});
    expect(res.body.errors[0].field).toBe('body');
  });

  it('rejects invalid status', async () => {
    const res = await patchExpect400(taskId, { status: 'FINISHED' });
    expect(res.body.errors.some((e) => e.field === 'status')).toBe(true);
  });

  it('rejects invalid priority', async () => {
    const res = await patchExpect400(taskId, { priority: 'urgent' });
    expect(res.body.errors.some((e) => e.field === 'priority')).toBe(true);
  });

  it('rejects empty string title', async () => {
    const res = await patchExpect400(taskId, { title: '' });
    expect(res.body.errors.some((e) => e.field === 'title')).toBe(true);
  });

  it('rejects description over 500 characters', async () => {
    const res = await patchExpect400(taskId, { description: 'x'.repeat(501) });
    expect(res.body.errors.some((e) => e.field === 'description')).toBe(true);
  });

  it('rejects unknown fields', async () => {
    const res = await patchExpect400(taskId, { danger: 'inject' });
    expect(res.body.errors.some((e) => e.field === 'danger')).toBe(true);
  });

  it('task remains unchanged after a rejected patch', async () => {
    await patchExpect400(taskId, { status: 'WRONG' });

    const res = await request(app).get(`/api/v1/tasks/${taskId}`);
    expect(res.body.data.status).toBe('todo');
    expect(res.body.data.title).toBe('Patch target');
    expect(res.body.data.priority).toBe('medium');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 9. PATCH unknown task
// ═════════════════════════════════════════════════════════════════════════════

describe('PATCH /api/v1/tasks/:id — unknown task', () => {
  it('returns 404 for an unknown id', async () => {
    const res = await request(app)
      .patch('/api/v1/tasks/no-such-id')
      .set('Content-Type', 'application/json')
      .send({ status: 'done' });

    expect(res.status).toBe(404);
    expect(res.body.status).toBe('fail');
  });

  it('does not expose stack trace in 404 response', async () => {
    const res = await request(app)
      .patch('/api/v1/tasks/no-such-id')
      .set('Content-Type', 'application/json')
      .send({ status: 'done' });

    expect(res.body.stack).toBeUndefined();
    expect(res.body.stackTrace).toBeUndefined();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 10. DELETE /api/v1/tasks/:id
// ═════════════════════════════════════════════════════════════════════════════

describe('DELETE /api/v1/tasks/:id — delete task', () => {
  it('deletes an existing task and returns 204 with no body', async () => {
    const created = (await createTask({ title: 'To delete' })).body.data;

    const delRes = await request(app).delete(`/api/v1/tasks/${created.id}`);
    expect(delRes.status).toBe(204);
    expect(delRes.text).toBe('');
  });

  it('deleted task is no longer retrievable (404)', async () => {
    const created = (await createTask({ title: 'Gone soon' })).body.data;
    await request(app).delete(`/api/v1/tasks/${created.id}`);

    const res = await request(app).get(`/api/v1/tasks/${created.id}`);
    expect(res.status).toBe(404);
  });

  it('returns 404 for an unknown id', async () => {
    const res = await request(app).delete('/api/v1/tasks/ghost-id');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('fail');
  });

  it('does not expose stack trace in DELETE 404 response', async () => {
    const res = await request(app).delete('/api/v1/tasks/ghost-id');
    expect(res.body.stack).toBeUndefined();
  });

  it('does not affect other tasks when one is deleted', async () => {
    const t1 = (await createTask({ title: 'Keep me' })).body.data;
    const t2 = (await createTask({ title: 'Delete me' })).body.data;

    await request(app).delete(`/api/v1/tasks/${t2.id}`);

    const res = await request(app).get('/api/v1/tasks');
    expect(res.body.data).toHaveLength(1);
    expect(res.body.data[0].id).toBe(t1.id);
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 11. Unknown routes
// ═════════════════════════════════════════════════════════════════════════════

describe('Unknown routes — 404 fallback', () => {
  it('GET unknown path returns 404', async () => {
    const res = await request(app).get('/api/v1/nonexistent');
    expect(res.status).toBe(404);
    expect(res.body.status).toBe('error');
  });

  it('POST unknown path returns 404', async () => {
    const res = await request(app).post('/api/v2/tasks').send({});
    expect(res.status).toBe(404);
  });

  it('error response contains a message field', async () => {
    const res = await request(app).get('/totally-unknown');
    expect(res.body.message).toBeDefined();
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 12. Security — headers and error safety
// ═════════════════════════════════════════════════════════════════════════════

describe('Security', () => {
  it('Helmet sets X-Content-Type-Options header', async () => {
    const res = await request(app).get('/');
    // Helmet sets this on every response — safe to assert regardless of version
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });

  it('Helmet sets X-Frame-Options header', async () => {
    const res = await request(app).get('/');
    expect(res.headers['x-frame-options']).toBeDefined();
  });

  it('error responses do not expose internal file paths', async () => {
    const res = await request(app).get('/api/v1/tasks/bad-id');
    const body = JSON.stringify(res.body);
    expect(body).not.toMatch(/\/Users\//);
    expect(body).not.toMatch(/node_modules/);
    expect(body).not.toMatch(/\.js:/);
  });

  it('error responses do not expose raw Error objects', async () => {
    const res = await request(app).get('/api/v1/tasks/bad-id');
    expect(res.body.stack).toBeUndefined();
    expect(res.body.stackTrace).toBeUndefined();
    expect(typeof res.body.message).toBe('string');
  });
});

// ═════════════════════════════════════════════════════════════════════════════
// 13. Test isolation — each test starts with an empty store
// ═════════════════════════════════════════════════════════════════════════════

describe('Test isolation', () => {
  it('store is empty at the start of this test', async () => {
    const res = await request(app).get('/api/v1/tasks');
    expect(res.body.data).toHaveLength(0);
  });

  it('tasks created in one test do not bleed into the next', async () => {
    await createTask({ title: 'Isolation A' });
    await createTask({ title: 'Isolation B' });
    // This test has 2 tasks; the next test will have 0 because beforeEach resets
    const res = await request(app).get('/api/v1/tasks');
    expect(res.body.data).toHaveLength(2);
  });

  it('confirms previous test data does not persist (store was reset)', async () => {
    const res = await request(app).get('/api/v1/tasks');
    expect(res.body.data).toHaveLength(0);
  });
});
