"use strict";
/**
 * vitest 注册型 shim —— 容器内 node_modules/vitest 占位（非真实 vitest）。
 *
 * 契约 = scripts/vitest-shim-runner.mjs：所有用例/钩子登记进
 * globalThis.__qcVt = { tests: [{name, fn}], beforeAll/beforeEach/afterEach/afterAll: [fn] }，
 * 由 vitest-gate.mjs（esbuild 打包 alias vitest -> 本文件 + 独立 node 进程执行）驱动。
 *
 * 2026-11-19 重建说明：原 shim 为 untracked 本地文件，npm ci（按 lock 重建
 * node_modules）将其清除；本文件按 runner 契约 + 最小集 matcher 面重建
 * （toContain/toBe/toEqual/toHaveLength/toBeGreaterThan(OrEqual)/toMatchObject/
 *  toBeDefined/.not；vi.fn/hoisted；vi.mock 与 fake timers 不支持——门局限，
 *  与原声明一致）。
 */
const st = (globalThis.__qcVt = globalThis.__qcVt || {
  tests: [],
  beforeAll: [],
  beforeEach: [],
  afterEach: [],
  afterAll: [],
});

function describe(_name, fn) {
  if (typeof fn === "function") fn();
  return undefined;
}
function register(name, fn) {
  st.tests.push({ name: name, fn: fn });
  return undefined;
}
function it(name, fn) { return register(name, fn); }
it.skip = function (name) { return register(name + " (skipped)", function () {}); };
it.only = register;
it.each = function (rows) {
  return function (name, fn) {
    rows.forEach(function (r, i) {
      register(name.replace("%p", JSON.stringify(r)) + " [" + i + "]", function () { return fn.apply(null, Array.isArray(r) ? r : [r]); });
    });
  };
};
function test(name, fn) { return register(name, fn); }
test.skip = it.skip;
test.only = register;
test.each = it.each;

function beforeAll(fn) { st.beforeAll.push(fn); }
function beforeEach(fn) { st.beforeEach.push(fn); }
function afterEach(fn) { st.afterEach.push(fn); }
function afterAll(fn) { st.afterAll.push(fn); }

function eqDeepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (a === null || b === null || typeof a !== "object" || typeof b !== "object") return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  var ka = Object.keys(a), kb = Object.keys(b);
  if (ka.length !== kb.length) return false;
  return ka.every(function (k) { return Object.prototype.hasOwnProperty.call(b, k) && eqDeepEqual(a[k], b[k]); });
}
function matchObject(actual, subset) {
  if (actual === null || subset === null || typeof actual !== "object" || typeof subset !== "object" || Array.isArray(actual) || Array.isArray(subset)) {
    return Object.is(actual, subset);
  }
  return Object.keys(subset).every(function (k) {
    if (!Object.prototype.hasOwnProperty.call(actual, k)) return false;
    var s = subset[k], a2 = actual[k];
    if (typeof s === "object" && s !== null) return matchObject(a2, s);
    return Object.is(a2, s);
  });
}
function fmt(v) {
  try { var s = JSON.stringify(v); return (typeof s === "string" ? s : String(v)).slice(0, 400); } catch (e) { return String(v); }
}
function expect(actual) {
  function api(negated) {
    function wrap(ok, label) {
      var result = negated ? !ok : ok;
      if (!result) {
        throw new Error("expect(" + fmt(actual) + ")" + (negated ? ".not" : "") + "." + label + " 断言失败");
      }
      return api(negated);
    }
    return {
      toBe: function (e) { return wrap(Object.is(actual, e), "toBe(" + fmt(e) + ")"); },
      toEqual: function (e) { return wrap(eqDeepEqual(actual, e), "toEqual(" + fmt(e) + ")"); },
      toContain: function (item) {
        if (typeof actual === "string") return wrap(actual.indexOf(item) !== -1, "toContain");
        if (Array.isArray(actual)) return wrap(actual.indexOf(item) !== -1, "toContain");
        throw new Error("expect(...).toContain: actual 非 string/array");
      },
      toHaveLength: function (n) { return wrap(actual != null && actual.length === n, "toHaveLength(" + n + ")"); },
      toBeGreaterThan: function (n) { return wrap(actual > n, "toBeGreaterThan(" + n + ")"); },
      toBeGreaterThanOrEqual: function (n) { return wrap(actual >= n, "toBeGreaterThanOrEqual(" + n + ")"); },
      toBeLessThan: function (n) { return wrap(actual < n, "toBeLessThan(" + n + ")"); },
      toBeLessThanOrEqual: function (n) { return wrap(actual <= n, "toBeLessThanOrEqual(" + n + ")"); },
      toBeDefined: function () { return wrap(actual !== undefined, "toBeDefined"); },
      toBeUndefined: function () { return wrap(actual === undefined, "toBeUndefined"); },
      toBeNull: function () { return wrap(actual === null, "toBeNull"); },
      toBeTruthy: function () { return wrap(!!actual, "toBeTruthy"); },
      toBeFalsy: function () { return wrap(!actual, "toBeFalsy"); },
      toBeInstanceOf: function (C) { return wrap(actual instanceof C, "toBeInstanceOf"); },
      toThrow: function (re) {
        var threw = false, msg = "";
        try { actual(); } catch (e) { threw = true; msg = String(e); }
        return wrap(threw && (re == null || re.test(msg)), "toThrow");
      },
      toMatchObject: function (obj) { return wrap(matchObject(actual, obj), "toMatchObject"); },
      toMatch: function (re) { return wrap(typeof actual === "string" && re.test(actual), "toMatch"); },
      toBeCloseTo: function (n, d) { return wrap(Math.abs(actual - n) < Math.pow(10, -(d == null ? 2 : d)), "toBeCloseTo"); },
      toBeTypeOf: function (t) { return wrap(typeof actual === t, "toBeTypeOf(" + t + ")"); },
      get not() { return api(true); },
    };
  }
  return api(false);
}

function UNSUPPORTED(what) {
  return function () {
    throw new Error("vitest-shim: " + what + " 不支持（门局限：无 vi.mock / fake timers / 快照；宿主 vitest 通道覆盖）");
  };
}
const vi = {
  fn: function (impl) {
    var f = function () {
      var args = Array.prototype.slice.call(arguments);
      f.mock.calls.push(args);
      f.mock.lastCall = args;
      var r = impl ? impl.apply(this, args) : undefined;
      f.mock.results.push({ type: "return", value: r });
      return r;
    };
    f.mock = { calls: [], results: [], lastCall: null };
    return f;
  },
  hoisted: function (cb) { return cb(); },
  mock: UNSUPPORTED("vi.mock"),
  unmock: UNSUPPORTED("vi.unmock"),
  mocked: function (x) { return x; },
  useFakeTimers: UNSUPPORTED("vi.useFakeTimers"),
  useRealTimers: UNSUPPORTED("vi.useRealTimers"),
  advanceTimersByTime: UNSUPPORTED("vi.advanceTimersByTime"),
  advanceTimersByTimeAsync: UNSUPPORTED("vi.advanceTimersByTimeAsync"),
  clearAllMocks: function () {},
  resetAllMocks: function () {},
  stubGlobal: UNSUPPORTED("vi.stubGlobal"),
};

module.exports = { describe: describe, it: it, test: test, beforeAll: beforeAll, beforeEach: beforeEach, afterEach: afterEach, afterAll: afterAll, expect: expect, vi: vi };
module.exports.default = module.exports;
