export const WORKER_SOURCE = `
var runtimeId = crypto.randomUUID();
postMessage({ type: "ready", runtimeId: runtimeId });

function formatArg(value) {
  if (typeof value === "string") return value;
  try { return JSON.stringify(value); }
  catch (err) { return String(value); }
}

function sanitize(value, seen) {
  if (!seen) seen = new WeakSet();
  if (value === null) return null;
  var t = typeof value;
  if (t === "number") return (value === value && value !== Infinity && value !== -Infinity) ? value : null;
  if (t === "string" || t === "boolean") return value;
  if (t === "bigint") return value.toString();
  if (t === "undefined" || t === "function" || t === "symbol") return null;
  if (t === "object") {
    if (seen.has(value)) return "[circular]";
    seen.add(value);
    if (Array.isArray(value)) return value.map(function (item) { return sanitize(item, seen); });
    var out = {};
    var keys = Object.keys(value);
    for (var i = 0; i < keys.length; i++) out[keys[i]] = sanitize(value[keys[i]], seen);
    return out;
  }
  return null;
}

self.onmessage = function (event) {
  var data = event.data || {};
  var id = data.id;
  var source = data.source;
  var args = data.args;
  var logs = [];
  var started = Date.now();
  function push(level, parts) {
    var text = parts.map(formatArg).join(" ");
    logs.push(level === "log" ? text : "[" + level + "] " + text);
    if (logs.length > 200) logs.shift();
  }
  var sandboxConsole = {
    log: function () { push("log", Array.prototype.slice.call(arguments)); },
    info: function () { push("info", Array.prototype.slice.call(arguments)); },
    warn: function () { push("warn", Array.prototype.slice.call(arguments)); },
    error: function () { push("error", Array.prototype.slice.call(arguments)); }
  };
  try {
    var fn = new Function("console", "args", "Math", "JSON", "Object", "Number", "Error",
      '"use strict";\\n' +
      "var eval = undefined;\\n" +
      "var Function = undefined;\\n" +
      "var globalThis = undefined;\\n" +
      "var self = undefined;\\n" +
      "var window = undefined;\\n" +
      "var document = undefined;\\n" +
      "var fetch = undefined;\\n" +
      "var WebSocket = undefined;\\n" +
      "var XMLHttpRequest = undefined;\\n" +
      "var importScripts = undefined;\\n" +
      "var postMessage = undefined;\\n" +
      "var indexedDB = undefined;\\n" +
      "var localStorage = undefined;\\n" +
      "var sessionStorage = undefined;\\n" +
      "var navigator = undefined;\\n" +
      "var location = undefined;\\n" +
      "var caches = undefined;\\n" +
      "var process = undefined;\\n" +
      source + "\\n" +
      'if (typeof solve !== "function") throw new Error("JIT module has no solve(args)");\\n' +
      "var __r = solve(args);\\n" +
      'if (__r && typeof __r.then === "function") throw new Error("Async JIT is not admitted");\\n' +
      "return __r;"
    );
    var value = fn(sandboxConsole, args, Math, JSON, Object, Number, Error);
    postMessage({
      type: "result",
      id: id,
      result: { ok: true, value: sanitize(value), logs: logs, durationMs: Date.now() - started }
    });
  } catch (err) {
    postMessage({
      type: "result",
      id: id,
      result: {
        ok: false,
        error: err && err.message ? String(err.message) : String(err),
        logs: logs,
        durationMs: Date.now() - started
      }
    });
  }
};
`;
