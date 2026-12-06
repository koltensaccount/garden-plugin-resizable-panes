const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const path = require("node:path");
const source = fs.readFileSync(path.join(__dirname, "../assets/resizable-panes.js"), "utf8");

function makeClassList(initial = []) {
  const set = new Set(initial);
  return {
    add(...names) { names.forEach(name => set.add(name)); },
    remove(...names) { names.forEach(name => set.delete(name)); },
    contains(name) { return set.has(name); },
    toggle(name, force) {
      if (force === undefined) {
        if (set.has(name)) { set.delete(name); return false; }
        set.add(name); return true;
      }
      if (force) set.add(name); else set.delete(name);
      return !!force;
    },
    _set: set
  };
}

function boot(enabled = true, stored = {}, width = 1440, paneMode = {}, scriptConfigJson = null) {
  const observed = [];
  const frames = [];
  const timers = [];
  const listeners = {};
  const documentListeners = {};
  const pane = {
    querySelector: () => null,
    getBoundingClientRect: () => ({ right: 250, width: 250, height: paneMode.height === undefined ? 800 : paneMode.height })
  };
  const content = { classList: { contains: () => false } };
  const splitters = new Map();
  const bodyClasses = makeClassList();
  const classes = bodyClasses._set;
  const variables = new Map();
  let focusedEl = null;
  const body = {
    style: { setProperty() {} },
    classList: bodyClasses,
    appendChild(el) { splitters.set(el.className.split(" ")[1], el); }
  };
  const document = {
    addEventListener(name, callback) { documentListeners[name] = callback; },
    getElementById(id) {
      if (id === "dg-resizable-panes-config" && scriptConfigJson !== null) {
        return { textContent: scriptConfigJson };
      }
      return null;
    },
    body,
    readyState: "complete",
    documentElement: { style: { setProperty(key, value) { variables.set(key, value); } } },
    querySelector(selector) {
      if (selector === ".filetree-wrapper" || selector.includes("#page-panel")) return pane;
      if (selector.includes("main.content")) return content;
      return splitters.get(selector.slice(1)) || null;
    },
    querySelectorAll: selector => selector === ".dg-rp-splitter" ? [...splitters.values()].filter(el => el.className.startsWith("dg-rp-splitter ")) : [],
    createElement: () => ({
      events: {},
      classList: makeClassList(),
      setAttribute() {},
      focus() { focusedEl = this; },
      addEventListener(name, callback) { this.events[name] = callback; },
      remove() { splitters.delete(this.className.split(" ")[1]); }
    })
  };
  const window = {
    DG_RESIZABLE_PANES: scriptConfigJson !== null ? undefined : { enabled },
    innerWidth: width,
    addEventListener(name, fn) { listeners[name] = fn; },
    removeEventListener(name) { delete listeners[name]; },
    requestAnimationFrame(fn) { frames.push(fn); return frames.length; },
    cancelAnimationFrame() { frames.length = 0; },
    setTimeout(fn) { timers.push(fn); }
  };
  vm.runInNewContext(source, {
    document, window,
    getComputedStyle: () => ({ flexDirection: paneMode.direction || "row", display: paneMode.display || "flex", visibility: "visible" }),
    requestAnimationFrame: window.requestAnimationFrame,
    localStorage: {
      getItem(key) { return stored[key] || null; },
      setItem(key, value) { stored[key] = value; }
    },
    MutationObserver: class {
      constructor(callback) { this.callback = callback; }
      observe(target, options) { observed.push({ target, options, callback: this.callback }); }
    }
  });
  return {
    observed, frames, timers, listeners, documentListeners, body, splitters, stored, window, classes, variables,
    getFocused: () => focusedEl
  };
}

test("late password unlock reallocates the revealed panel without resize or pane mutations", () => {
  const mode = { height: 0, display: "none" };
  const runtime = boot(true, {}, 1600, mode);
  runtime.frames.shift()();
  runtime.timers.forEach(fn => fn());
  while (runtime.frames.length) runtime.frames.shift()();
  assert.equal(runtime.variables.get("--dg-rp-right-effective-width"), "0px");
  mode.height = 800; mode.display = "flex";
  assert.equal(typeof runtime.documentListeners["dg:note-unlocked"], "function");
  runtime.documentListeners["dg:note-unlocked"]();
  runtime.documentListeners["dg:note-unlocked"]();
  assert.equal(runtime.frames.length, 1, "Unlock updates are batched");
  runtime.frames.shift()();
  assert.equal(runtime.variables.get("--dg-rp-right-effective-width"), "300px");
  assert(runtime.splitters.has("dg-rp-right-splitter"));
  const mainRight = parseFloat(runtime.variables.get("--dg-rp-left-effective-width")) + parseFloat(runtime.variables.get("--dg-rp-gap")) + parseFloat(runtime.variables.get("--dg-rp-content-width"));
  const panelLeft = 1600 - parseFloat(runtime.variables.get("--dg-rp-right-effective-width"));
  assert(mainRight <= panelLeft - 24, "Revealed panel has its own space");
});

test("desktop panel allocation does not depend on positive height or horizontal flex direction", () => {
  const runtime = boot(true, {}, 1600, { height: 0, direction: "column" });
  runtime.frames.shift()();
  assert(runtime.classes.has("dg-rp-right-managed"));
  assert(runtime.splitters.has("dg-rp-right-splitter"));
  assert.equal(runtime.variables.get("--dg-rp-right-effective-width"), "300px");
});

test("core sheet boundary disables custom geometry even when computed flex direction is row", () => {
  const runtime = boot(true, {}, 1401); runtime.frames.shift()();
  assert(runtime.classes.has("dg-rp-active"));
  assert(runtime.splitters.has("dg-rp-right-splitter"));
  for (const width of [1400, 1200, 1001, 1000, 390]) {
    runtime.window.innerWidth = width; runtime.listeners.resize(); runtime.frames.shift()();
    assert(!runtime.classes.has("dg-rp-active"));
    assert(!runtime.classes.has("dg-rp-right-managed"));
    assert.equal(runtime.splitters.size, 0);
    assert.equal(runtime.variables.get("--dg-rp-right-effective-width"), "0px");
    assert.equal(runtime.variables.get("--dg-rp-right-gap"), "0px");
  }
  runtime.window.innerWidth = 1401; runtime.listeners.resize(); runtime.frames.shift()();
  assert(runtime.classes.has("dg-rp-active"));
  assert(runtime.splitters.has("dg-rp-right-splitter"));
});

test("layout never observes its own mutations and visibility updates are batched", () => {
  const runtime = boot();
  assert.equal(runtime.observed.length, 2);
  for (const observation of runtime.observed) {
    assert.notEqual(observation.target, runtime.body);
    assert.equal(observation.options.subtree, undefined);
    observation.callback();
    observation.callback();
  }
  assert.equal(runtime.frames.length, 1);
  runtime.frames.shift()();
  assert.equal(runtime.splitters.size, 2);
  assert.equal(runtime.frames.length, 0);
  runtime.timers.forEach(fn => fn());
  runtime.listeners.resize();
  assert.equal(runtime.frames.length, 1);
  runtime.frames.shift()();
  assert.equal(runtime.frames.length, 0);
});

test("compact layout reserves visible navigation and clamps saved reading width", () => {
  const runtime = boot(true, { "dgResizablePanes.noteWidth": "1200" }, 1200);
  runtime.frames.shift()();
  assert(runtime.classes.has("dg-rp-compact"));
  assert.equal(runtime.variables.get("--dg-rp-compact-left"), "274px");
  assert.equal(runtime.variables.get("--dg-rp-compact-width"), "906px");
  runtime.window.innerWidth = 1000; runtime.listeners.resize(); runtime.frames.shift()();
  assert(!runtime.classes.has("dg-rp-compact"), "Mobile navigation remains core-owned");
  runtime.window.innerWidth = 1600; runtime.listeners.resize(); runtime.frames.shift()();
  assert(!runtime.classes.has("dg-rp-compact"));
  assert(runtime.classes.has("dg-rp-active"));
});

test("disabled runtime leaves the page alone", () => {
  const runtime = boot(false);
  assert.equal(runtime.frames.length, 0);
  assert.equal(runtime.observed.length, 0);
  assert.equal(runtime.timers.length, 0);
});

test("reads JSON config script safely when window.DG_RESIZABLE_PANES is absent", () => {
  const disabled = boot(true, {}, 1600, {}, JSON.stringify({ enabled: false }));
  assert.equal(disabled.frames.length, 0);
  const custom = boot(true, {}, 1600, {}, JSON.stringify({ defaultLeftWidth: 310 }));
  custom.frames.shift()();
  assert.equal(custom.variables.get("--dg-rp-left-width"), "310px");
});

test("persisted noteWidth is clamped to the 480-1440px range", () => {
  const tiny = boot(true, { "dgResizablePanes.noteWidth": "1" }, 1600);
  tiny.frames.shift()();
  assert.equal(tiny.variables.get("--dg-rp-content-width"), "480px");
  const huge = boot(true, { "dgResizablePanes.noteWidth": "9999" }, 2400);
  huge.frames.shift()();
  assert.equal(huge.variables.get("--dg-rp-content-width"), "1440px");
});

test("releasing at minimum saves the collapsed pane and allows button reopening with focus transfer", () => {
  const runtime = boot();
  runtime.frames.shift()();
  const splitter = runtime.splitters.get("dg-rp-left-splitter");
  splitter.events.mousedown({ type: "mousedown", button: 0, clientX: 260, preventDefault() {} });
  runtime.listeners.mousemove({ type: "mousemove", buttons: 1, clientX: 200, preventDefault() {} });
  while (runtime.frames.length) runtime.frames.shift()();
  assert.equal(runtime.splitters.has("dg-rp-left-splitter"), true, "Splitter stays connected during drag");
  assert.equal(splitter.classList.contains("dg-rp-splitter-collapsed"), true);
  assert.equal(typeof runtime.listeners.mousemove, "function");
  assert.equal(runtime.stored["dgResizablePanes.leftClosed"], undefined);
  runtime.listeners.mouseup();
  assert.equal(runtime.splitters.has("dg-rp-left-splitter"), false, "Collapsed splitter removed on endDrag");
  assert.equal(runtime.stored["dgResizablePanes.leftClosed"], "true");
  assert.equal(runtime.listeners.mousemove, undefined);
  const persisted = boot(true, runtime.stored);
  persisted.frames.shift()();
  assert.equal(persisted.splitters.has("dg-rp-left-splitter"), false);
  persisted.splitters.get("dg-rp-restore-left").events.click();
  assert.equal(persisted.splitters.has("dg-rp-left-splitter"), true);
  assert.equal(persisted.getFocused(), persisted.splitters.get("dg-rp-left-splitter"), "Focus returns to reopened splitter");
  assert.equal(persisted.stored["dgResizablePanes.leftClosed"], "false");
});

test("Escape cancels an active drag without persisting changes", () => {
  const runtime = boot();
  runtime.frames.shift()();
  const splitter = runtime.splitters.get("dg-rp-left-splitter");
  splitter.events.mousedown({ type: "mousedown", button: 0, clientX: 260, preventDefault() {} });
  runtime.listeners.mousemove({ type: "mousemove", buttons: 1, clientX: 180, preventDefault() {} });
  while (runtime.frames.length) runtime.frames.shift()();
  assert.equal(runtime.classes.has("dg-rp-left-closed"), true);
  runtime.listeners.keydown({ key: "Escape", preventDefault() {} });
  assert.equal(runtime.classes.has("dg-rp-dragging"), false);
  assert.equal(runtime.classes.has("dg-rp-left-closed"), false);
  assert.equal(runtime.stored["dgResizablePanes.leftClosed"], undefined);
  assert.equal(runtime.variables.get("--dg-rp-left-width"), "260px");
});

for (const side of ["left", "right"]) {
  test(side + " pane can snap closed and reopen repeatedly during the same drag", () => {
    const runtime = boot();
    runtime.frames.shift()();
    const splitter = runtime.splitters.get("dg-rp-" + side + "-splitter");
    splitter.events.mousedown({ type: "mousedown", button: 0, clientX: 500, preventDefault() {} });
    const collapsedX = side === "left" ? 420 : 620;
    const reopenedX = side === "left" ? 540 : 460;
    for (let attempt = 0; attempt < 2; attempt++) {
      runtime.listeners.mousemove({ type: "mousemove", buttons: 1, clientX: collapsedX, preventDefault() {} });
      while (runtime.frames.length) runtime.frames.shift()();
      assert.equal(runtime.splitters.has("dg-rp-" + side + "-splitter"), true);
      assert.equal(splitter.classList.contains("dg-rp-splitter-collapsed"), true);
      assert.equal(runtime.stored["dgResizablePanes." + side + "Closed"], undefined);
      runtime.listeners.mousemove({ type: "mousemove", buttons: 1, clientX: reopenedX, preventDefault() {} });
      while (runtime.frames.length) runtime.frames.shift()();
      assert.equal(splitter.classList.contains("dg-rp-splitter-collapsed"), false);
    }
    runtime.listeners.mouseup();
    assert.equal(runtime.stored["dgResizablePanes." + side + "Closed"], "false");
    assert.equal(runtime.listeners.mousemove, undefined);
  });
}
