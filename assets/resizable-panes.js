(function () {
  "use strict";

  function readScriptConfig() {
    var el = document.getElementById && document.getElementById("dg-resizable-panes-config");
    if (!el || !el.textContent) return {};
    try {
      var parsed = JSON.parse(el.textContent);
      return parsed && typeof parsed === "object" ? parsed : {};
    } catch (_) {
      return {};
    }
  }

  var config = Object.assign(
    {
      enabled: true,
      defaultLeftWidth: 260,
      defaultRightWidth: 300,
      minPaneWidth: 200,
      maxViewportPercent: 40,
      mainMinWidth: 560,
      paneGap: 24,
      persistWidths: true
    },
    readScriptConfig(),
    window.DG_RESIZABLE_PANES || {}
  );

  if (!config.enabled) return;
  if (window.dgResizableInitialized) return;
  window.dgResizableInitialized = true;

  var STORAGE_LEFT = "dgResizablePanes.leftWidth";
  var STORAGE_RIGHT = "dgResizablePanes.rightWidth";
  var MIN_READING_WIDTH = 480;
  var MAX_READING_WIDTH = 1440;
  // Digital Garden switches its page panel into a bottom sheet at 1400px and below.
  var PAGE_PANEL_SHEET_BREAKPOINT = 1400;

  function viewportWidth() {
    return (document.documentElement && document.documentElement.clientWidth) || window.innerWidth;
  }

  function sheetLayout() {
    return window.matchMedia
      ? window.matchMedia("(max-width: 1400px)").matches
      : viewportWidth() <= PAGE_PANEL_SHEET_BREAKPOINT;
  }

  var state = {
    leftClosed: readClosed("left"),
    rightClosed: readClosed("right"),
    leftWidth: readNumber(STORAGE_LEFT, asNumber(config.defaultLeftWidth, 260)),
    rightWidth: readNumber(STORAGE_RIGHT, asNumber(config.defaultRightWidth, 300)),
    activeDrag: null,
    startX: 0,
    startLeft: 0,
    startRight: 0,
    startLeftClosed: false,
    startRightClosed: false,
    dragFrame: null
  };
  var preferred = { leftWidth: state.leftWidth, rightWidth: state.rightWidth };
  var rawReadingWidth = readNumber("dgResizablePanes.noteWidth", 0);
  var readingWidth = rawReadingWidth > 0 ? clamp(rawReadingWidth, MIN_READING_WIDTH, MAX_READING_WIDTH) : 0;

  function readClosed(side) {
    if (!config.persistWidths) return false;
    try { return localStorage.getItem("dgResizablePanes." + side + "Closed") === "true"; }
    catch (_) { return false; }
  }

  function saveClosed() {
    if (!config.persistWidths) return;
    try {
      localStorage.setItem("dgResizablePanes.leftClosed", String(state.leftClosed));
      localStorage.setItem("dgResizablePanes.rightClosed", String(state.rightClosed));
    } catch (_) {}
  }

  function asNumber(value, fallback) {
    var number = Number(value);
    return Number.isFinite(number) && number > 0 ? number : fallback;
  }

  function readNumber(key, fallback) {
    if (!config.persistWidths) return fallback;
    try {
      var value = Number(localStorage.getItem(key));
      return Number.isFinite(value) && value > 0 ? value : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function writeNumber(key, value) {
    if (!config.persistWidths) return;
    try {
      localStorage.setItem(key, String(Math.round(value)));
    } catch (_) {}
  }

  function clamp(value, min, max) {
    return Math.max(min, Math.min(max, value));
  }

  function getEls() {
    return {
      left: document.querySelector(".filetree-wrapper"),
      right: document.querySelector("#page-panel.sidebar, .sidebar#page-panel"),
      content: document.querySelector("main.content")
    };
  }

  function hasVisibleBox(el) {
    if (!el) return false;
    var rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0;
  }

  function isRendered(el) {
    if (!el || el.hidden) return false;
    if (getComputedStyle(el).display === "none") return false;
    if (typeof el.getClientRects === "function") return el.getClientRects().length > 0;
    return true;
  }

  function rightIsDesktop(el) {
    return !sheetLayout() && isRendered(el);
  }

  function getLimits(leftExists, rightExists) {
    var minPane = asNumber(config.minPaneWidth, 200);
    var mainMin = asNumber(config.mainMinWidth, 560);
    var gap = asNumber(config.paneGap, 24);
    var maxRatio = clamp(asNumber(config.maxViewportPercent, 40), 5, 80) / 100;
    var paneCount = (leftExists ? 1 : 0) + (rightExists ? 1 : 0);
    var vw = viewportWidth();
    var viewportMax = Math.floor(vw * maxRatio);
    var spaceBound = paneCount > 0
      ? Math.floor((vw - mainMin - gap * 2) / paneCount)
      : viewportMax;

    return {
      minPane: minPane,
      maxPane: Math.max(minPane, Math.min(viewportMax, spaceBound)),
      mainMin: mainMin,
      gap: gap
    };
  }

  function canUseResizableLayout(leftExists, rightExists, content) {
    if (!content || content.classList.contains("canvas-page")) return false;
    if (sheetLayout()) return false;

    var limits = getLimits(leftExists, rightExists);
    var paneMinimums = (leftExists ? limits.minPane : 0) + (rightExists ? limits.minPane : 0);
    var gapSpace = limits.gap * 2;
    return viewportWidth() >= paneMinimums + limits.mainMin + gapSpace;
  }

  function enforceBounds(leftExists, rightExists) {
    var limits = getLimits(leftExists, rightExists);

    if (leftExists) {
      state.leftWidth = clamp(state.leftWidth, limits.minPane, limits.maxPane);
    }

    if (rightExists) {
      state.rightWidth = clamp(state.rightWidth, limits.minPane, limits.maxPane);
    }

    var left = leftExists ? state.leftWidth : 0;
    var right = rightExists ? state.rightWidth : 0;
    var gapSpace = limits.gap * 2;
    var availableMain = viewportWidth() - left - right - gapSpace;

    if (availableMain < limits.mainMin) {
      var deficit = limits.mainMin - availableMain;
      var leftCanGive = leftExists ? Math.max(0, state.leftWidth - limits.minPane) : 0;
      var rightCanGive = rightExists ? Math.max(0, state.rightWidth - limits.minPane) : 0;
      var totalCanGive = leftCanGive + rightCanGive;

      if (totalCanGive > 0) {
        state.leftWidth -= deficit * (leftCanGive / totalCanGive);
        state.rightWidth -= deficit * (rightCanGive / totalCanGive);
      }

      if (leftExists) {
        state.leftWidth = clamp(state.leftWidth, limits.minPane, limits.maxPane);
      }

      if (rightExists) {
        state.rightWidth = clamp(state.rightWidth, limits.minPane, limits.maxPane);
      }
    }

    return limits;
  }

  function ensureSplitter(className, label, side) {
    var existing = document.querySelector("." + className);
    if (existing) return existing;

    var splitter = document.createElement("div");
    splitter.className = "dg-rp-splitter " + className;
    splitter.setAttribute("role", "separator");
    splitter.setAttribute("aria-label", label);
    splitter.setAttribute("aria-orientation", "vertical");
    splitter.tabIndex = 0;
    splitter.addEventListener("keydown", function (event) {
      if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
      event.preventDefault();
      var els = getEls();
      var limits = getLimits(
        !state.leftClosed && isRendered(els.left) && hasVisibleBox(els.left),
        !state.rightClosed && rightIsDesktop(els.right)
      );
      var step = event.shiftKey ? 40 : 10;
      var delta = (event.key === "ArrowRight" ? 1 : -1) * (side === "left" ? 1 : -1) * step;
      var width = event.key === "Home" ? limits.minPane : event.key === "End" ? limits.maxPane : state[side + "Width"] + delta;
      state[side + "Closed"] = width < limits.minPane;
      if (!state[side + "Closed"]) preferred[side + "Width"] = clamp(width, limits.minPane, limits.maxPane);
      writeNumber(side === "left" ? STORAGE_LEFT : STORAGE_RIGHT, preferred[side + "Width"]);
      saveClosed();
      applyLayout();
      if (state[side + "Closed"]) {
        var restoreBtn = document.querySelector(".dg-rp-restore-" + side);
        if (restoreBtn) restoreBtn.focus();
      }
    });
    splitter.addEventListener("mousedown", function (event) {
      beginDrag(event, side);
    });
    splitter.addEventListener("touchstart", function (event) {
      beginDrag(event, side);
    }, { passive: false });
    document.body.appendChild(splitter);
    return splitter;
  }

  function removeSplitters() {
    document.querySelectorAll(".dg-rp-splitter").forEach(function (el) {
      el.remove();
    });
  }

  function updateRestore(side, visible) {
    var className = "dg-rp-restore-" + side;
    var button = document.querySelector("." + className);
    if (!visible) {
      if (button) button.remove();
      return;
    }
    if (button) return;
    button = document.createElement("button");
    button.type = "button";
    button.className = "dg-rp-restore " + className;
    button.title = side === "left" ? "Open navigation pane" : "Open page panel";
    button.setAttribute("aria-label", button.title);
    button.innerHTML = "<i data-lucide=\"panel-" + side + "-open\"></i><span aria-hidden=\"true\">" + (side === "left" ? "&rsaquo;" : "&lsaquo;") + "</span>";
    button.addEventListener("click", function () {
      state[side + "Closed"] = false;
      document.body.classList.remove("dg-rp-" + side + "-closed");
      saveClosed();
      applyLayout();
      var splitter = document.querySelector(".dg-rp-" + side + "-splitter");
      if (splitter && typeof splitter.focus === "function") splitter.focus();
    });
    document.body.appendChild(button);
    if (window.lucide) window.lucide.createIcons();
  }

  function applyLayout() {
    if (!state.activeDrag) {
      state.leftWidth = preferred.leftWidth;
      state.rightWidth = preferred.rightWidth;
    }

    // Batch all DOM measurements before mutating classes or custom properties.
    var els = getEls();
    var vw = viewportWidth();
    var isSheet = sheetLayout();
    var leftManaged = !isSheet && isRendered(els.left);
    var rightManaged = !isSheet && isRendered(els.right);
    var leftVisible = leftManaged && (state.leftClosed || (hasVisibleBox(els.left) && getComputedStyle(els.left).visibility !== "hidden"));
    var leftExists = !state.leftClosed && leftVisible;
    var rightExists = !state.rightClosed && rightManaged;
    var canResize = canUseResizableLayout(leftExists, rightExists, els.content);

    var compactData = null;
    if (!canResize) {
      var isCompactRange = window.matchMedia
        ? window.matchMedia("(min-width: 1001px) and (max-width: 1400px)").matches
        : vw > 1000 && isSheet;
      if (isCompactRange && els.content && !els.content.classList.contains("canvas-page") && isRendered(els.left) && hasVisibleBox(els.left) && getComputedStyle(els.left).visibility !== "hidden") {
        var edge = els.left.getBoundingClientRect().right;
        var sidebar = els.left.querySelector(".filetree-sidebar");
        if (sidebar) edge = Math.max(edge, sidebar.getBoundingClientRect().right);
        var compactGap = asNumber(config.paneGap, 24);
        var room = Math.max(0, vw - edge - compactGap - 20);
        compactData = { left: edge + compactGap, room: room };
      }
    }

    // Apply DOM writes.
    document.body.classList.remove("dg-rp-compact");
    document.body.classList.toggle("dg-rp-width-selected", readingWidth > 0);
    document.body.style.setProperty("--dg-rp-note-width", readingWidth > 0 ? readingWidth + "px" : "none");

    if (!canResize) {
      endDrag();
      document.body.classList.remove("dg-rp-active", "dg-rp-left-managed", "dg-rp-right-managed", "dg-rp-left-closed", "dg-rp-right-closed");
      document.documentElement.style.setProperty("--dg-rp-left-effective-width", "0px");
      document.documentElement.style.setProperty("--dg-rp-right-effective-width", "0px");
      document.documentElement.style.setProperty("--dg-rp-right-gap", "0px");
      removeSplitters();
      updateRestore("left", false);
      updateRestore("right", false);
      if (compactData) {
        document.documentElement.style.setProperty("--dg-rp-compact-left", compactData.left + "px");
        document.documentElement.style.setProperty(
          "--dg-rp-compact-width",
          readingWidth > 0
            ? Math.min(readingWidth, compactData.room) + "px"
            : "min(var(--dg-content-max-width, 760px), " + compactData.room + "px)"
        );
        document.body.classList.add("dg-rp-compact");
      }
      return;
    }

    var limits = enforceBounds(leftExists, rightExists);
    var available = vw - (leftExists ? state.leftWidth : 0) - (rightExists ? state.rightWidth : 0) - limits.gap * 2;
    document.documentElement.style.setProperty("--dg-rp-content-width", Math.round(Math.min(readingWidth || available, available)) + "px");

    document.documentElement.style.setProperty("--dg-rp-left-width", Math.round(state.leftWidth) + "px");
    document.documentElement.style.setProperty("--dg-rp-right-width", Math.round(state.rightWidth) + "px");
    document.documentElement.style.setProperty("--dg-rp-left-effective-width", leftExists ? Math.round(state.leftWidth) + "px" : "0px");
    document.documentElement.style.setProperty("--dg-rp-right-effective-width", rightExists ? Math.round(state.rightWidth) + "px" : "0px");
    document.documentElement.style.setProperty("--dg-rp-gap", Math.round(limits.gap) + "px");
    document.documentElement.style.setProperty("--dg-rp-left-gap", Math.round(limits.gap) + "px");
    document.documentElement.style.setProperty("--dg-rp-right-gap", Math.round(limits.gap) + "px");
    document.documentElement.style.setProperty("--dg-rp-main-min-width", Math.round(limits.mainMin) + "px");

    document.body.classList.add("dg-rp-active");
    document.body.classList.toggle("dg-rp-left-managed", leftManaged);
    document.body.classList.toggle("dg-rp-right-managed", rightManaged);
    document.body.classList.toggle("dg-rp-left-closed", leftManaged && state.leftClosed);
    document.body.classList.toggle("dg-rp-right-closed", rightManaged && state.rightClosed);
    updateRestore("left", leftManaged && state.leftClosed && state.activeDrag !== "left");
    updateRestore("right", rightManaged && state.rightClosed && state.activeDrag !== "right");

    if (leftExists) {
      var leftHandle = ensureSplitter("dg-rp-left-splitter", "Resize left navigation pane", "left");
      if (leftHandle.classList) leftHandle.classList.remove("dg-rp-splitter-collapsed");
    } else {
      var leftSplitter = document.querySelector(".dg-rp-left-splitter");
      if (leftSplitter) {
        if (state.activeDrag === "left") {
          // Keep the touch target connected until endDrag() so touchmove/touchend still bubble to window.
          if (leftSplitter.classList) leftSplitter.classList.add("dg-rp-splitter-collapsed");
        } else {
          leftSplitter.remove();
        }
      }
    }

    if (rightExists) {
      var rightHandle = ensureSplitter("dg-rp-right-splitter", "Resize right sidebar pane", "right");
      if (rightHandle.classList) rightHandle.classList.remove("dg-rp-splitter-collapsed");
    } else {
      var rightSplitter = document.querySelector(".dg-rp-right-splitter");
      if (rightSplitter) {
        if (state.activeDrag === "right") {
          if (rightSplitter.classList) rightSplitter.classList.add("dg-rp-splitter-collapsed");
        } else {
          rightSplitter.remove();
        }
      }
    }

    ["left", "right"].forEach(function (side) {
      var handle = document.querySelector(".dg-rp-" + side + "-splitter");
      if (!handle) return;
      handle.setAttribute("aria-valuemin", String(limits.minPane));
      handle.setAttribute("aria-valuemax", String(limits.maxPane));
      handle.setAttribute("aria-valuenow", String(Math.round(state[side + "Width"])));
      handle.setAttribute("aria-valuetext", Math.round(state[side + "Width"]) + " pixels");
    });
  }

  function getAvailableContentWidth() {
    var vw = viewportWidth();
    var els = getEls();
    if (!sheetLayout()) {
      var leftManaged = isRendered(els.left);
      var rightManaged = isRendered(els.right);
      var leftExists = !state.leftClosed && leftManaged && hasVisibleBox(els.left);
      var rightExists = !state.rightClosed && rightManaged;
      if (canUseResizableLayout(leftExists, rightExists, els.content)) {
        var limits = getLimits(leftExists, rightExists);
        return Math.max(0, vw - (leftExists ? state.leftWidth : 0) - (rightExists ? state.rightWidth : 0) - limits.gap * 2);
      }
    }
    var isCompactRange = window.matchMedia
      ? window.matchMedia("(min-width: 1001px) and (max-width: 1400px)").matches
      : vw > 1000 && sheetLayout();
    if (isCompactRange && els.left && isRendered(els.left) && hasVisibleBox(els.left)) {
      var edge = els.left.getBoundingClientRect().right;
      var sidebar = els.left.querySelector(".filetree-sidebar");
      if (sidebar) edge = Math.max(edge, sidebar.getBoundingClientRect().right);
      return Math.max(0, vw - edge - asNumber(config.paneGap, 24) - 20);
    }
    return Math.max(0, vw - 32);
  }

  function pointX(event) {
    if (event.touches && event.touches[0]) return event.touches[0].clientX;
    if (event.changedTouches && event.changedTouches[0]) return event.changedTouches[0].clientX;
    return event.clientX;
  }

  function scheduleDragApply() {
    if (state.dragFrame !== null) return;
    state.dragFrame = requestAnimationFrame(function () {
      state.dragFrame = null;
      applyLayout();
    });
  }

  function beginDrag(event, side) {
    if (event.type === "mousedown" && event.button !== 0) return;
    event.preventDefault();

    state.activeDrag = side;
    state.startX = pointX(event);
    state.startLeft = state.leftWidth;
    state.startRight = state.rightWidth;
    state.startLeftClosed = state.leftClosed;
    state.startRightClosed = state.rightClosed;

    document.body.classList.add("dg-rp-dragging");
    var handle = document.querySelector(".dg-rp-" + side + "-splitter");
    if (handle && handle.classList) handle.classList.add("dg-rp-splitter-active");

    window.addEventListener("mousemove", onDrag, { passive: false });
    window.addEventListener("mouseup", endDrag, { passive: true });
    window.addEventListener("touchmove", onDrag, { passive: false });
    window.addEventListener("touchend", endDrag, { passive: true });
    window.addEventListener("touchcancel", endDrag, { passive: true });
    window.addEventListener("blur", endDrag);
    window.addEventListener("keydown", onDragKeydown);
  }

  function onDragKeydown(event) {
    if (event.key !== "Escape" || !state.activeDrag) return;
    event.preventDefault();
    state.leftWidth = state.startLeft;
    state.rightWidth = state.startRight;
    state.leftClosed = state.startLeftClosed;
    state.rightClosed = state.startRightClosed;
    endDrag(true);
  }

  function onDrag(event) {
    if (!state.activeDrag) return;
    if (event.type === "mousemove" && typeof event.buttons === "number" && event.buttons === 0) {
      endDrag();
      return;
    }
    event.preventDefault();

    var els = getEls();
    var side = state.activeDrag;
    // Reserve room for the dragged pane even while it is temporarily collapsed.
    var limits = getLimits(
      side === "left" || (isRendered(els.left) && hasVisibleBox(els.left)),
      rightIsDesktop(els.right) && (side === "right" || !state.rightClosed)
    );
    var x = pointX(event);

    var width = side === "left" ? state.startLeft + x - state.startX : state.startRight - x + state.startX;
    state[side + "Closed"] = width <= limits.minPane;
    if (!state[side + "Closed"]) {
      state[side + "Width"] = clamp(width, limits.minPane, limits.maxPane);
      document.body.classList.remove("dg-rp-" + side + "-closed");
    }

    scheduleDragApply();
  }

  function endDrag(cancelled) {
    if (!state.activeDrag) return;
    var isCancelled = cancelled === true;
    if (state.dragFrame !== null) {
      if (typeof window.cancelAnimationFrame === "function") window.cancelAnimationFrame(state.dragFrame);
      state.dragFrame = null;
    }
    var side = state.activeDrag;
    if (!isCancelled && !state[side + "Closed"]) preferred[side + "Width"] = state[side + "Width"];
    state.activeDrag = null;
    document.body.classList.remove("dg-rp-dragging");
    document.querySelectorAll(".dg-rp-splitter").forEach(function (el) {
      if (el.classList) {
        el.classList.remove("dg-rp-splitter-active");
        el.classList.remove("dg-rp-splitter-collapsed");
      }
    });

    if (!isCancelled) {
      writeNumber(STORAGE_LEFT, preferred.leftWidth);
      writeNumber(STORAGE_RIGHT, preferred.rightWidth);
      saveClosed();
    }

    window.removeEventListener("mousemove", onDrag);
    window.removeEventListener("mouseup", endDrag);
    window.removeEventListener("touchmove", onDrag);
    window.removeEventListener("touchend", endDrag);
    window.removeEventListener("touchcancel", endDrag);
    window.removeEventListener("blur", endDrag);
    window.removeEventListener("keydown", onDragKeydown);

    applyLayout();
  }

  function boot() {
    var pageContent = getEls().content;
    if (!pageContent || pageContent.classList.contains("canvas-page")) return;
    if (window.DGNavTools) {
      var button = document.createElement("button");
      button.type = "button";
      button.title = "Reading width";
      button.setAttribute("aria-label", "Reading width");
      button.innerHTML = "<i data-lucide=\"move-horizontal\"></i><span aria-hidden=\"true\">&harr;</span>";
      window.DGNavTools.mount("dg-reading-width-control", button);
      var dialog = document.createElement("dialog");
      dialog.className = "dg-rp-width-dialog";
      dialog.setAttribute("aria-label", "Reading width");
      dialog.innerHTML = "<form method=\"dialog\"><label for=\"dg-reading-width\">Reading width</label><div><input id=\"dg-reading-width\" type=\"range\" min=\"" + MIN_READING_WIDTH + "\" max=\"" + MAX_READING_WIDTH + "\" step=\"20\"><output></output></div><p class=\"dg-rp-width-note\" aria-live=\"polite\" hidden></p><footer><button type=\"button\" class=\"dg-rp-width-reset\">Full width</button><button type=\"submit\">Done</button></footer></form>";
      document.body.appendChild(dialog);
      var slider = dialog.querySelector("input");
      var output = dialog.querySelector("output");
      var note = dialog.querySelector(".dg-rp-width-note");
      function showWidth() {
        slider.value = String(readingWidth || MAX_READING_WIDTH);
        output.textContent = readingWidth ? readingWidth + " px" : "Full";
        slider.setAttribute("aria-valuetext", readingWidth ? readingWidth + " pixels" : "Full width");
        var vw = viewportWidth();
        var avail = Math.round(getAvailableContentWidth());
        if (avail < MIN_READING_WIDTH) {
          note.textContent = "Applies on wider screens (this screen fits " + avail + " px).";
          note.hidden = false;
        } else if (readingWidth > 0 && readingWidth > avail) {
          note.textContent = "Showing at " + avail + " px to fit this screen.";
          note.hidden = false;
        } else if (vw <= 500) {
          note.textContent = "Applies on wider screens.";
          note.hidden = false;
        } else {
          note.textContent = "";
          note.hidden = true;
        }
      }
      function saveWidth() {
        if (config.persistWidths) try { localStorage.setItem("dgResizablePanes.noteWidth", String(readingWidth)); } catch (_) {}
        applyLayout();
        showWidth();
        document.dispatchEvent(new CustomEvent("dg:layout-change"));
      }
      button.addEventListener("click", function () { showWidth(); if (!dialog.open) dialog.showModal(); });
      dialog.addEventListener("click", function (event) { if (event.target === dialog) dialog.close(); });
      slider.addEventListener("input", function () {
        readingWidth = clamp(Number(slider.value), MIN_READING_WIDTH, MAX_READING_WIDTH);
        saveWidth();
      });
      dialog.querySelector(".dg-rp-width-reset").addEventListener("click", function () {
        readingWidth = 0;
        saveWidth();
      });
      if (window.lucide) window.lucide.createIcons();
    }
    var queued = false;
    function scheduleApply() {
      if (queued) return;
      queued = true;
      requestAnimationFrame(function () {
        queued = false;
        applyLayout();
      });
    }

    scheduleApply();
    window.addEventListener("resize", scheduleApply, { passive: true });
    window.addEventListener("load", scheduleApply, { once: true });
    // Unlock changes ancestor CSS visibility, not the observed pane attributes.
    document.addEventListener("dg:note-unlocked", scheduleApply);

    // Observe only pane visibility. Watching body would observe our own writes.
    var observer = new MutationObserver(scheduleApply);
    var els = getEls();
    [els.left, els.right].forEach(function (pane) {
      if (pane) observer.observe(pane, {
        attributes: true,
        attributeFilter: ["class", "style", "hidden"]
      });
    });
    if (window.ResizeObserver && els.left) {
      var navigationSizeObserver = new ResizeObserver(scheduleApply);
      navigationSizeObserver.observe(els.left);
      var sidebar = els.left.querySelector(".filetree-sidebar");
      if (sidebar) navigationSizeObserver.observe(sidebar);
    }
    [50, 150, 350, 800, 1500].forEach(function (delay) {
      window.setTimeout(scheduleApply, delay);
    });
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot, { once: true });
  } else {
    boot();
  }
})();
