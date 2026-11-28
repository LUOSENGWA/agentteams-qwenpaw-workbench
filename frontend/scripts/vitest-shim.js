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
 *
 * 2026-11-28 缺口补齐第二轮（全量门首跑 @ beta9.55 tip 暴露三层缺口，
 * 全部判为门基础设施缺口非源码缺陷）：mockClear/mockReset/mockRestore +
 * toHaveBeenCalled(Times/With)/toHaveBeenLastCalledWith（mock 调用态）+
 * toThrow(string 子串) + eqDeepEqual 对齐 vitest toEqual 语义（undefined
 * 属性视为不存在）。
 *
 * 2026-11-28 缺口补齐（gate 覆盖回归）：.resolves / .rejects 异步断言链
 * （语义 = 真实 vitest 子集：resolves.* 断言 resolved 值；rejects.* 断言
 * rejected 错误，promise 未 reject 则断言失败）。触发 = 全量 gate 首跑
 * （beta9.55 tip）发现 workspace-files ③/③c 用例用 expect(p).resolves
 * 原 shim 无此面 = TypeError 假失败 + ③c 悬挂 promise 跨用例污染 ③d
 * calls 数组 = 门基础设施缺口（非源码缺陷），如实补齐并复跑全量门。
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
  if (Array.isArray(a)) {
    return a.length === b.length && a.every(function (v, i) { return eqDeepEqual(v, b[i]); });
  }
  // toEqual 语义（对齐真实 vitest）：值为 undefined 的属性视为不存在
  // （toStrictEqual 才区分，门未提供该面）——2026-11-28 缺口补齐：
  // m2-modules ①e 源码单版本形态产出 requires:undefined 键，原严格键数
  // 比较致假失败（fmt=JSON.stringify 丢 undefined 键 = 两边显示相同却断言失败）。
  var ka = Object.keys(a).filter(function (k) { return a[k] !== undefined; });
  var kb = Object.keys(b).filter(function (k) { return b[k] !== undefined; });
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
        // 对齐真实 vitest：string = 消息子串匹配；RegExp = test；
        // class/函数 = 其余分支（门未深究，如实按字符串处理）。
        var threw = false, msg = "";
        try { actual(); } catch (e) { threw = true; msg = String(e && e.message ? e.message : e); }
        var okMsg = re == null ? true
          : (typeof re === "string" ? msg.indexOf(re) !== -1
            : (typeof re.test === "function" ? re.test(msg) : msg.indexOf(String(re)) !== -1));
        return wrap(threw && okMsg, "toThrow");
      },
      toMatchObject: function (obj) { return wrap(matchObject(actual, obj), "toMatchObject"); },
      toMatch: function (re) { return wrap(typeof actual === "string" && re.test(actual), "toMatch"); },
      toBeCloseTo: function (n, d) { return wrap(Math.abs(actual - n) < Math.pow(10, -(d == null ? 2 : d)), "toBeCloseTo"); },
      toBeTypeOf: function (t) { return wrap(typeof actual === t, "toBeTypeOf(" + t + ")"); },
      // mock 调用态 matcher（2026-11-28 门缺口补齐：files-dnd-detail-trash
      // 2 用例死于 expect(fn).not.toHaveBeenCalled is not a function）。
      toHaveBeenCalled: function () {
        var c = actual && actual.mock && actual.mock.calls;
        if (!c) throw new Error("expect(fn).toHaveBeenCalled: fn 非 vi.fn() mock");
        return wrap(c.length > 0, "toHaveBeenCalled");
      },
      toHaveBeenCalledTimes: function (n) {
        var c = actual && actual.mock && actual.mock.calls;
        if (!c) throw new Error("expect(fn).toHaveBeenCalledTimes: fn 非 vi.fn() mock");
        return wrap(c.length === n, "toHaveBeenCalledTimes(" + n + ")（实际=" + c.length + "）");
      },
      toHaveBeenCalledWith: function () {
        var c = actual && actual.mock && actual.mock.calls;
        if (!c) throw new Error("expect(fn).toHaveBeenCalledWith: fn 非 vi.fn() mock");
        var expected = Array.prototype.slice.call(arguments);
        var hit = c.some(function (call) { return eqDeepEqual(call, expected); });
        return wrap(hit, "toHaveBeenCalledWith(" + fmt(expected) + ")");
      },
      toHaveBeenLastCalledWith: function () {
        var c = actual && actual.mock && actual.mock.calls;
        if (!c || c.length === 0) throw new Error("expect(fn).toHaveBeenLastCalledWith: fn 未被调用");
        var expected = Array.prototype.slice.call(arguments);
        return wrap(eqDeepEqual(c[c.length - 1], expected), "toHaveBeenLastCalledWith(" + fmt(expected) + ")");
      },
      // .resolves / .rejects —— 异步断言链（真实 vitest API 子集补齐，
      // 2026-11-28 gate 缺口修复：workspace-files ③/③c 用例使用本 API，
      // shim 原仅同步 matcher 面 = expect(p).resolves = undefined → TypeError）。
      get resolves() {
        var mk = function (neg) {
          function wrapA(ok, label) {
            var result = neg ? !ok : ok;
            if (!result) throw new Error("expect(<promise>).resolves" + (neg ? ".not" : "") + "." + label + " 断言失败（resolved=" + "见错误上下文" + "）");
            return mk(neg);
          }
          return {
            toBe: async function (e) { var v = await Promise.resolve(actual); return wrapA(Object.is(v, e), "toBe(" + fmt(e) + ")（实际=" + fmt(v) + "）"); },
            toEqual: async function (e) { var v = await Promise.resolve(actual); return wrapA(eqDeepEqual(v, e), "toEqual(" + fmt(e) + ")（实际=" + fmt(v) + "）"); },
            toBeDefined: async function () { var v = await Promise.resolve(actual); return wrapA(v !== undefined, "toBeDefined"); },
            toBeUndefined: async function () { var v = await Promise.resolve(actual); return wrapA(v === undefined, "toBeUndefined"); },
            toBeNull: async function () { var v = await Promise.resolve(actual); return wrapA(v === null, "toBeNull"); },
            toBeTruthy: async function () { var v = await Promise.resolve(actual); return wrapA(!!v, "toBeTruthy"); },
            toBeFalsy: async function () { var v = await Promise.resolve(actual); return wrapA(!v, "toBeFalsy"); },
            toBeInstanceOf: async function (C) { var v = await Promise.resolve(actual); return wrapA(v instanceof C, "toBeInstanceOf"); },
            toContain: async function (item) {
              var v = await Promise.resolve(actual);
              if (typeof v === "string" || Array.isArray(v)) return wrapA(v.indexOf(item) !== -1, "toContain");
              throw new Error("expect(...).resolves.toContain: resolved 值非 string/array");
            },
            toHaveLength: async function (n) { var v = await Promise.resolve(actual); return wrapA(v != null && v.length === n, "toHaveLength(" + n + ")"); },
            get not() { return mk(true); },
          };
        };
        return mk(false);
      },
      get rejects() {
        var mkR = function (neg) {
          function wrapA(ok, label) {
            var result = neg ? !ok : ok;
            if (!result) throw new Error("expect(<promise>).rejects" + (neg ? ".not" : "") + "." + label + " 断言失败");
            return mkR(neg);
          }
          function settle() {
            return Promise.resolve(actual).then(
              function (v) { return { rejected: false, value: v }; },
              function (e) { return { rejected: true, value: e }; }
            );
          }
          return {
            toBe: async function (e) { var r = await settle(); return wrapA(r.rejected && Object.is(r.value, e), "toBe(" + fmt(e) + ")（" + (r.rejected ? "rejected=" + fmt(r.value) : "promise 未 reject（resolved=" + fmt(r.value) + "）") + "）"); },
            toBeInstanceOf: async function (C) { var r = await settle(); return wrapA(r.rejected && r.value instanceof C, "toBeInstanceOf"); },
            toThrow: async function (re) {
              // string = 消息子串匹配（对齐真实 vitest；2026-11-28 m2-modules
              // ①c/③ 用例 rejects.toThrow("HTTP 404") 死于此分支 RegExp-only）。
              var r = await settle();
              var msg = String(r.value && (r.value.message || r.value));
              var okMsg = re == null ? true
                : (typeof re === "string" ? msg.indexOf(re) !== -1
                  : (typeof re.test === "function" ? re.test(msg) : msg.indexOf(String(re)) !== -1));
              return wrapA(r.rejected && okMsg, "toThrow");
            },
            get not() { return mkR(true); },
          };
        };
        return mkR(false);
      },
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
    // mockClear/mockReset/mockRestore 补齐（2026-11-28 门缺口：chat-cache
    // 14 用例 + chat-replace-aggregate 3 用例全组死于 fetchMock.mockClear
    // is not a function = 门基础设施缺口，非源码缺陷）。
    var implRef = { impl: impl };
    var f = function () {
      var args = Array.prototype.slice.call(arguments);
      f.mock.calls.push(args);
      f.mock.lastCall = args;
      var im = implRef.impl;
      var r = im ? im.apply(this, args) : undefined;
      f.mock.results.push({ type: "return", value: r });
      return r;
    };
    f.mock = {
      calls: [],
      results: [],
      lastCall: null,
      mockClear: function () {
        f.mock.calls.length = 0;
        f.mock.results.length = 0;
        f.mock.lastCall = null;
        return f;
      },
      mockReset: function () { f.mockClear(); implRef.impl = undefined; return f; },
      mockRestore: function () { f.mockReset(); return f; },
    };
    // 顶层别名（对齐真实 vitest：mock 方法同时挂在 fn 与 fn.mock 上——
    // 2026-11-28 第一轮只挂 fn.mock 层，fetchMock.mockClear() 顶层调用
    // 仍 undefined = 门缺口未闭环）。
    f.mockClear = f.mock.mockClear;
    f.mockReset = f.mock.mockReset;
    f.mockRestore = f.mock.mockRestore;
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
