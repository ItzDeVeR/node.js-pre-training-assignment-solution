/**
 * task-05.js
 * Extend your Task 04 server by adding EventEmitter functionality,
 * logging, analytics, and new endpoints.
 *
 * Implement all TODOs below.
 */

const http = require("http");
const url = require("url");
const { EventEmitter } = require("events");

// ---------- Utilities ----------

function sendJson(res, status, body) {
  const data = JSON.stringify(body);
  res.writeHead(status, {
    "Content-Type": "application/json; charset=utf-8",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET,POST,PUT,DELETE,OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  });
  res.end(data);
}

function parseIdFromPath(pathname) {
  const m = pathname.match(/^\/todos\/(\d+)$/);
  return m ? Number(m[1]) : null;
}

async function parseBody(req) {
  return new Promise((resolve, reject) => {
    let data = "";
    req.on("data", (chunk) => (data += chunk));
    req.on("end", () => {
      if (!data) return resolve({});
      try {
        const json = JSON.parse(data);
        resolve(json);
      } catch (e) {
        reject(new Error("Invalid JSON"));
      }
    });
    req.on("error", reject);
  });
}

function nowISO() {
  return new Date().toISOString();
}

// ---------- Analytics ----------

class AnalyticsTracker {
  constructor() {
    this.stats = {
      totalCreated: 0,
      totalUpdated: 0,
      totalDeleted: 0,
      totalViews: 0,
      errors: 0,
      dailyStats: {},
    };
  }
  _bumpDaily(field) {
    const day = new Date().toISOString().slice(0, 10);
    if (!this.stats.dailyStats[day]) this.stats.dailyStats[day] = { created: 0, updated: 0, deleted: 0, views: 0 };
    this.stats.dailyStats[day][field] += 1;
  }
  trackCreated() {
    this.stats.totalCreated += 1; this._bumpDaily("created");
  }
  trackUpdated() {
    this.stats.totalUpdated += 1; this._bumpDaily("updated");
  }
  trackDeleted() {
    this.stats.totalDeleted += 1; this._bumpDaily("deleted");
  }
  trackViewed() {
    this.stats.totalViews += 1; this._bumpDaily("views");
  }
  trackError() {
    this.stats.errors += 1;
  }
  getStats() {
    return this.stats;
  }
}

// ---------- Console Logger ----------
class ConsoleLogger {
  todoCreated(data) {
    console.log(
      `📝 [${data.timestamp}] Created "${data.todo.title}" (ID: ${data.todo.id})`
    );
  }
  todoUpdated(data) {
    console.log(
      `✏️  [${data.timestamp}] Updated ID ${
        data.newTodo.id
      }; changed: ${data.changes.join(", ")}`
    );
  }
  todoDeleted(data) {
    console.log(
      `🗑️  [${data.timestamp}] Deleted "${data.todo.title}" (ID: ${data.todo.id})`
    );
  }
  todoViewed(data) {
    console.log(`👁️  [${data.timestamp}] Viewed ID ${data.todo.id}`);
  }
  todosListed(data) {
    console.log(`📃 [${data.timestamp}] Listed todos count=${data.count}`);
  }
  todoNotFound(data) {
    console.warn(
      `⚠️  [${data.timestamp}] Not found: id=${data.todoId} op=${data.operation}`
    );
  }
  validationError(data) {
    console.error(
      `❌ [${data.timestamp}] Validation error: ${data.errors.join(", ")}`
    );
  }
  serverError(data) {
    console.error(
      `💥 [${data.timestamp}] Server error in ${data.operation}: ${
        data.error && data.error.message
      }`
    );
  }
}

// ---------- Validation ----------
function validateTodoPayload(payload, isCreate = false) {
  const errors = [];
  const out = {};

  if (isCreate && (typeof payload.title !== "string" || payload.title.trim() === "")) {
    errors.push("Title is required");
  }
  if (payload.title !== undefined && (typeof payload.title !== "string" || payload.title.trim() === "")) { 
    errors.push("Title is invalid");
  }
  if (payload.description !== undefined && typeof payload.description !== "string") {
    errors.push("Description is invalid");
  }
  if (payload.completed !== undefined && typeof payload.completed !== "boolean") {
    errors.push("Completed must be boolean");
  }
  if (typeof payload.title === "string") {
    out.title = payload.title.trim();
  }
  if (payload.description !== undefined) {
    out.description = payload.description;
  }
  if (payload.completed !== undefined) {
    out.completed = payload.completed;
  }

  return { errors, values: out };
}

class TodoServer extends EventEmitter {
  constructor(port = 3000) {
    super();
    this.port = port;
    this.todos = [];
    this.nextId = 1;

    this.analytics = new AnalyticsTracker();
    this.logger = new ConsoleLogger();
    this.recentEvents = [];
    this.server = null;

    this._wireDefaultListeners();
  }

  _wireDefaultListeners() {
    const remember = (eventType) => (data) => {
      this.recentEvents.push({ eventType, timestamp: nowISO(), data });
      if (this.recentEvents.length > 100) this.recentEvents.shift();
    };
    // Remember all key events for /events
    [
      "todoCreated",
      "todoUpdated",
      "todoDeleted",
      "todoViewed",
      "todosListed",
      "todoNotFound",
      "validationError",
      "serverError",
    ].forEach((evt) => this.on(evt, remember(evt)));

    // Logging
    this.on("todoCreated", (d) => this.logger.todoCreated(d));
    this.on("todoUpdated", (d) => this.logger.todoUpdated(d));
    this.on("todoDeleted", (d) => this.logger.todoDeleted(d));
    this.on("todoViewed", (d) => this.logger.todoViewed(d));
    this.on("todosListed", (d) => this.logger.todosListed(d));
    this.on("todoNotFound", (d) => this.logger.todoNotFound(d));
    this.on("validationError", (d) => this.logger.validationError(d));
    this.on("serverError", (d) => this.logger.serverError(d));

    // Analytics
    this.on("todoCreated", () => this.analytics.trackCreated());
    this.on("todoUpdated", () => this.analytics.trackUpdated());
    this.on("todoDeleted", () => this.analytics.trackDeleted());
    this.on("todoViewed", () => this.analytics.trackViewed());
    this.on("validationError", () => this.analytics.trackError());
    this.on("serverError", () => this.analytics.trackError());
  }

  /**
   * Start the server
   */
  async start() {
    this.server = http.createServer((req, res) => this._handleRequest(req, res));
    await new Promise((resolve) => this.server.listen(this.port, resolve));
  }

  /**
   * Stop the server
   */
  async stop() {
    if (this.server) await new Promise((resolve) => this.server.close(resolve));
  }

  /**
   * Handle incoming requests
   */
  async _handleRequest(req, res) {
    const parsed = url.parse(req.url, true);
    const pathname = parsed.pathname;
    const info = {
      method: req.method,
      url: req.url,
      userAgent: req.headers["user-agent"] || "",
      ip: req.socket.remoteAddress || "",
    };

    if (req.method === "OPTIONS") {
      return sendJson(res, 204, {});
    }

    try {
      if (pathname === "/analytics" && req.method === "GET") {
        return sendJson(res, 200, { success: true, data: this.analytics.getStats() });
      }

      if (pathname === "/events" && req.method === "GET") {
        const count = Number(parsed.query.last || 10);
        return sendJson(res, 200, { success: true, data: this.recentEvents.slice(-count) });
      }

      if (pathname === "/todos" && req.method === "GET") {
        let todos = this.todos;
        if (parsed.query.completed !== undefined) {
          todos = todos.filter((todo) => String(todo.completed) === parsed.query.completed);
        }
        this.emit("todosListed", { todos, count: todos.length, filters: parsed.query, timestamp: nowISO(), requestInfo: info });
        return sendJson(res, 200, { success: true, data: todos, count: todos.length });
      }

      if (pathname === "/todos" && req.method === "POST") {
        const body = await parseBody(req);
        const checked = validateTodoPayload(body, true);
        if (checked.errors.length > 0) {
          this.emit("validationError", { errors: checked.errors, data: body, requestInfo: info, timestamp: nowISO() });
          return sendJson(res, 400, { success: false, error: checked.errors.join(", ") });
        }
        const todo = {
          id: this.nextId++, title: checked.values.title,
          description: checked.values.description || "",
          completed: checked.values.completed || false,
          createdAt: nowISO(), updatedAt: nowISO(),
        };
        this.todos.push(todo);
        this.emit("todoCreated", { todo, timestamp: nowISO(), requestInfo: info });
        return sendJson(res, 201, { success: true, data: todo });
      }

      const id = parseIdFromPath(pathname);
      if (id !== null) {
        const index = this.todos.findIndex((t) => t.id === id);
        if (index < 0) {
          this.emit("todoNotFound", { todoId: id, operation: req.method, timestamp: nowISO(), requestInfo: info });
          return sendJson(res, 404, { success: false, error: "Todo not found" });
        }
        if (req.method === "GET") {
          this.emit("todoViewed", { todo: this.todos[index], timestamp: nowISO(), requestInfo: info });
          return sendJson(res, 200, { success: true, data: this.todos[index] });
        }
        if (req.method === "PUT") {
          const body = await parseBody(req);
          const checked = validateTodoPayload(body);
          if (checked.errors.length > 0) {
            this.emit("validationError", { errors: checked.errors, data: body, requestInfo: info, timestamp: nowISO() });
            return sendJson(res, 400, { success: false, error: checked.errors.join(", ") });
          }
          const oldTodo = { ...this.todos[index] };
          this.todos[index] = { ...this.todos[index], ...checked.values, updatedAt: nowISO() };
          this.emit("todoUpdated", { oldTodo, newTodo: this.todos[index], changes: Object.keys(checked.values), timestamp: nowISO(), requestInfo: info });
          return sendJson(res, 200, { success: true, data: this.todos[index] });
        }
        if (req.method === "DELETE") {
          const todo = this.todos.splice(index, 1)[0];
          this.emit("todoDeleted", { todo, timestamp: nowISO(), requestInfo: info });
          return sendJson(res, 200, { success: true, message: "Todo deleted successfully" });
        }
      }
      return sendJson(res, 404, { success: false, error: "Not found" });
    } catch (error) {
      if (error.message === "Invalid JSON") {
        this.emit("validationError", { errors: [error.message], data: {}, requestInfo: info, timestamp: nowISO() });
        return sendJson(res, 400, { success: false, error: error.message });
      }
      this.emit("serverError", { error, operation: req.method, requestInfo: info, timestamp: nowISO() });
      sendJson(res, 500, { success: false, error: error.message });
    }
  }
}

module.exports = { TodoServer };
