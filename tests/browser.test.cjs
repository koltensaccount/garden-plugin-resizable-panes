const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const http = require("node:http");
const { chromium } = require("playwright-core");
const root = path.resolve(__dirname, "..");
const manifest = JSON.parse(fs.readFileSync(path.join(root, "garden-plugin.json")));
const configNames = { "resizable-panes": "DG_RESIZABLE_PANES", "toc-settings": "DG_TOC_SETTINGS", "reading-progress": "DG_READING_PROGRESS", "theme-toggle": "DG_THEME_TOGGLE", "clean-print": "DG_CLEAN_PRINT" };
const peers = (process.env.DG_PEER_DIRS || "").split(path.delimiter).filter(Boolean).map(dir => ({ dir, manifest: JSON.parse(fs.readFileSync(path.join(dir, "garden-plugin.json"))) }));

function findPlaywrightCachedChromium() {
  const cacheDirs = [
    path.join(os.homedir(), "Library/Caches/ms-playwright"),
    path.join(os.homedir(), ".cache/ms-playwright")
  ];
  for (const cacheDir of cacheDirs) {
    if (!fs.existsSync(cacheDir)) continue;
    const entries = fs.readdirSync(cacheDir).filter(name => /^chromium-\d+$/.test(name)).sort().reverse();
    for (const entry of entries) {
      const base = path.join(cacheDir, entry);
      const candidates = [
        path.join(base, "chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        path.join(base, "chrome-mac/Chromium.app/Contents/MacOS/Chromium"),
        path.join(base, "chrome-mac/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing"),
        path.join(base, "chrome-linux/chrome")
      ];
      const hit = candidates.find(file => fs.existsSync(file));
      if (hit) return hit;
    }
  }
  return null;
}

function discoverBrowser() {
  if (process.env.CHROME_PATH && fs.existsSync(process.env.CHROME_PATH)) return process.env.CHROME_PATH;
  const systemCandidates = [
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge",
    "/usr/bin/google-chrome",
    "/usr/bin/chromium",
    "/usr/bin/chromium-browser"
  ];
  const systemHit = systemCandidates.find(file => fs.existsSync(file));
  if (systemHit) return systemHit;
  try {
    const pwPath = chromium.executablePath();
    if (pwPath && fs.existsSync(pwPath)) return pwPath;
  } catch (_) {}
  return findPlaywrightCachedChromium();
}

const chrome = discoverBrowser();

function fixture(url) {
  const query = new URL(url, "http://localhost").searchParams;
  if (query.has("panelCase")) return pagePanelFixture(query.get("panelCase"));
  const defaults = Object.fromEntries((manifest.settings || []).map(setting => [setting.key, setting.default]));
  const config = `<script type="application/json" id="dg-resizable-panes-config">${JSON.stringify(defaults).replace(/</g, "\\u003c")}</script>`;
  const body = query.has("canvas") ? "canvas-page" : "";
  const nav = query.has("noNav") ? "" : '<div><div class="filetree-wrapper"><nav class="filetree-sidebar"><h2>Compatibility Garden</h2><a href="/second/">Another note</a></nav></div></div>';
  const lockedCss = query.has("locked") ? "html.dg-note-locked .filetree-wrapper, html.dg-note-locked aside { display: none !important; }" : "";
  const lockedClass = query.has("locked") ? ' class="dg-note-locked"' : "";
  return `<!doctype html><html${lockedClass}><head><meta name="viewport" content="width=device-width"><title>Fixture note</title><link rel="stylesheet" href="/styles/_theme.test.css"><style>
  body{margin:0;background:var(--background-primary);color:var(--text-normal);font-family:Arial;--dg-content-font-size:18px;--dg-content-line-height:1.5;--dg-toc-font-size:16px;--dg-toc-max-height:70vh;--dg-toc-item-padding:4px 0;--dg-toc-indent:14px;--background-modifier-border:#777;--text-muted:#888}
  .filetree-wrapper{position:fixed;left:0;top:0;width:260px;height:100vh;display:flex;background:var(--background-secondary);z-index:10}.filetree-sidebar{width:100%;height:100%;box-sizing:border-box;padding:20px;display:flex;flex-direction:column}.sidebar{position:fixed;right:0;top:0;width:300px;height:100vh;display:flex;flex-direction:row}.sidebar-container{width:100%;padding:20px;box-sizing:border-box}.toc-container{max-height:var(--dg-toc-max-height);overflow:auto;font-size:var(--dg-toc-font-size)}.toc-container li{padding:var(--dg-toc-item-padding)}main.content{margin:0 324px 0 284px;max-width:700px;font-size:var(--dg-content-font-size);line-height:var(--dg-content-line-height);padding-top:30px}
  ${lockedCss}
  @media(max-width:1400px){.sidebar{flex-direction:column;width:100%;bottom:0;top:auto;max-height:80vh;visibility:hidden;transform:translateY(100%)}.sidebar.is-open{visibility:visible;transform:none}.toc-container{max-height:none}main.content{margin-right:20px}.filetree-wrapper{width:250px}}
  @media(max-width:999px){.filetree-wrapper{display:none}main.content{margin:20px}}
  </style>${(manifest.styles || []).map(file => `<link rel="stylesheet" href="/${file}">`).join("")}${config}${(manifest.scripts || []).map(file => `<script defer src="/${file}"></script>`).join("")}</head><body class="theme-dark">${nav}<main class="content ${body}"><header><h1>Fixture note</h1></header><h1 id="chapter">Chapter</h1><p>Introductory text <a href="https://example.com/reference">Reference</a>.</p><h2 id="first">First section</h2><p id="first-body">${"Readable paragraphs fill this section and make progress measurable. ".repeat(100)}</p><h3 id="nested">Nested heading</h3><p id="nested-body">Nested section text.</p><h2 id="second">Second section</h2><p>${"Second section content and conclusions. ".repeat(90)}</p><details><summary>Details</summary><p>Extra information</p></details></main><aside><div class="sidebar" id="page-panel"><div class="sidebar-container"><div class="toc-title-container">Contents</div><div class="toc-container"><nav class="toc"><ol><li><a href="#chapter">Chapter</a><ol><li><a href="#first">First section</a><ol><li><a href="#nested">Nested heading</a></li></ol></li><li><a href="#second">Second section</a></li></ol></li></ol></nav></div></div></div></aside></body></html>`;
}

function pagePanelFixture(kind) {
  const peerAssets = peers.map(({ manifest: m }, i) => `${(m.styles || []).map(f => `<link rel="stylesheet" href="/peers/${i}/${f}">`).join("")}${configNames[m.id] ? `<script>window.${configNames[m.id]}={};</script>` : ""}${(m.scripts || []).map(f => `<script defer src="/peers/${i}/${f}"></script>`).join("")}`).join("");
  const peer = process.env.DG_TOC_SETTINGS_DIR ? '<link rel="stylesheet" href="/peer-toc/styles/toc-settings.css"><script>window.DG_TOC_SETTINGS={noteSpacing:"Wide"};</script><script defer src="/peer-toc/assets/toc-settings.js"></script>' : "";
  const toc = ["pdf-toc", "toc-only"].includes(kind) ? '<div class="toc"><div class="toc-container"><nav><ol><li><a href="#section">Section</a></li></ol></nav></div></div>' : "";
  const backlinks = kind !== "toc-only" ? '<div class="backlinks"><div class="backlink-title">Pages mentioning this page</div><div class="backlink-list"><div class="backlink-card"><span class="no-backlinks-message">No other pages mentions this page</span></div></div></div>' : "";
  const graph = kind === "graph-backlinks" ? '<div class="graph"><div id="link-graph" style="height:250px;border:1px solid gray;box-sizing:border-box">Graph fixture</div></div>' : "";
  const panel = kind !== "no-panel" ? `<aside><div class="page-panel-backdrop"></div><div class="sidebar" id="page-panel"><div class="page-panel-header"><button class="page-panel-close">Close</button></div><div class="sidebar-container">${graph}${toc}${backlinks}</div></div></aside><button class="page-panel-toggle">On this page</button>` : "";
  const content = kind.startsWith("pdf") ? '<iframe class="pdf-embed" src="/fixture.pdf" title="Embedded PDF"></iframe>' : "<p>Ordinary Markdown note without a TOC.</p>";
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width">
    <link rel="stylesheet" href="/styles/_core.fixture.css"><style>
    body{--background-primary:#fff;--background-secondary:#eee;--text-normal:#111;--text-muted:#555;--background-modifier-border:#ccc;--dg-toc-buffer:80px}
    .pdf-embed{width:100%;height:450px;border:0}#embedded-content{width:73px;margin:5px;padding:0}
    ${kind === "compact" ? "@media(min-width:1001px) and (max-width:1400px){main.content{width:700px;margin-left:auto;margin-right:auto}.filetree-wrapper{width:300px}.filetree-sidebar{box-sizing:content-box;width:300px;padding:30px}}" : ""}
    .page-panel-toggle{display:none;position:fixed;bottom:10px;right:50px}@media(max-width:1400px){.page-panel-toggle{display:block}}
    </style>${manifest.styles.map(f => `<link rel="stylesheet" href="/${f}">`).join("")}
    <script>window.DG_RESIZABLE_PANES={};</script>${manifest.scripts.map(f => `<script defer src="/${f}"></script>`).join("")}${peer}${peerAssets}
    </head><body><div class="filetree-wrapper"><nav class="filetree-sidebar">Garden</nav></div>
    <main class="content">${content}<div class="content" id="embedded-content">Nested content</div></main>${panel}
    <script>
    const toggle=document.querySelector(".page-panel-toggle");
    function setOpen(open){document.querySelector("#page-panel")?.classList.toggle("is-open",open);document.body.classList.toggle("page-panel-open",open)}
    toggle?.addEventListener("click",()=>setOpen(!document.body.classList.contains("page-panel-open")));
    document.querySelector(".page-panel-close")?.addEventListener("click",()=>setOpen(false));
    matchMedia("(max-width:1400px)").addEventListener("change",e=>{if(!e.matches)setOpen(false)})
    </script></body></html>`;
}

test("browser feature, keyboard, touch, iframe, print, lock, dialog and responsive safety", { timeout: 60000 }, async () => {
  assert(chrome, "Install Chrome/Edge/Playwright Chromium or set CHROME_PATH");
  const server = http.createServer((req, res) => {
    const url = new URL(req.url, "http://localhost");
    if (url.pathname.startsWith("/peers/")) {
      const [, , index, ...parts] = url.pathname.split("/");
      const file = path.join(peers[Number(index)].dir, ...parts);
      res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/css");
      res.end(fs.readFileSync(file));
    } else if (url.pathname.startsWith("/peer-toc/") && process.env.DG_TOC_SETTINGS_DIR) {
      const file = path.join(process.env.DG_TOC_SETTINGS_DIR, url.pathname.slice("/peer-toc/".length));
      res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/css");
      res.end(fs.readFileSync(file));
    } else if (url.pathname === "/styles/_core.fixture.css") {
      res.setHeader("Content-Type", "text/css");
      res.end(fs.readFileSync(process.env.DG_UPSTREAM_CSS || path.join(root, "tests/fixtures/page-panel.css")));
    } else if (url.pathname === "/fixture.pdf") {
      const objects = ["<< /Type /Catalog /Pages 2 0 R >>", "<< /Type /Pages /Kids [3 0 R] /Count 1 >>", "<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] >>"];
      let pdf = "%PDF-1.4\n", offsets = [0];
      objects.forEach((object, index) => { offsets.push(Buffer.byteLength(pdf)); pdf += `${index + 1} 0 obj\n${object}\nendobj\n`; });
      const xref = Buffer.byteLength(pdf);
      pdf += "xref\n0 4\n0000000000 65535 f \n" + offsets.slice(1).map(offset => String(offset).padStart(10, "0") + " 00000 n \n").join("") + `trailer\n<< /Size 4 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
      res.setHeader("Content-Type", "application/pdf");
      res.end(pdf);
    } else if (url.pathname.startsWith("/styles/_theme.")) {
      res.setHeader("Content-Type", "text/css");
      const single = url.searchParams.get("single");
      const dark = ".theme-dark{--background-primary:#151719;--background-secondary:#202428;--text-normal:#f4f4f4;--interactive-accent:#8fbbaa;--text-accent:#8fbbaa;--text-on-accent:#111}";
      const light = ".theme-light{--background-primary:#fafafa;--background-secondary:#eeeeee;--text-normal:#171717;--interactive-accent:#367662;--text-accent:#367662;--text-on-accent:#fff}";
      res.end(single === "light" ? light : single === "dark" ? dark : dark + light);
    } else if (/^\/(assets|styles)\//.test(url.pathname)) {
      const file = path.join(root, url.pathname);
      res.setHeader("Content-Type", file.endsWith(".js") ? "text/javascript" : "text/css");
      res.end(fs.readFileSync(file));
    } else {
      res.setHeader("Content-Type", "text/html");
      res.end(fixture(req.url).replace("/styles/_theme.test.css", "/styles/_theme.test.css?single=" + (url.searchParams.get("single") || "")));
    }
  });
  await new Promise(resolve => server.listen(0, "127.0.0.1", resolve));
  const base = `http://127.0.0.1:${server.address().port}`;
  const browser = await chromium.launch({ executablePath: chrome, headless: true, args: ["--no-sandbox"] });
  try {
    const page = await browser.newPage({ viewport: { width: 1600, height: 900 } });
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    await page.goto(base);
    await page.waitForFunction(() => document.body.classList.contains("dg-rp-active"));

    // 1. Keyboard resizing + focus-visible suppression of full-height default outline
    const separator = page.locator(".dg-rp-left-splitter");
    await separator.focus();
    const outlineStyle = await separator.evaluate(el => getComputedStyle(el).outlineStyle);
    assert.equal(outlineStyle, "none", "Splitter suppresses default full-height browser focus box");
    const before = Number(await separator.getAttribute("aria-valuenow"));
    await page.keyboard.press("ArrowRight");
    assert.equal(Number(await separator.getAttribute("aria-valuenow")), before + 10);

    // 2. Keyboard collapse -> restore button focus -> Enter reopen -> splitter focus
    await page.keyboard.press("Home");
    await page.keyboard.press("ArrowLeft");
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("dg-rp-restore-left")), true, "Closing via keyboard focuses restore button");
    const restoreSize = await page.locator(".dg-rp-restore-left").boundingBox();
    assert(restoreSize.width >= 44 && restoreSize.height >= 44, "Restore button meets >= 44px target");
    await page.keyboard.press("Enter");
    assert.equal(await page.evaluate(() => document.activeElement?.classList.contains("dg-rp-left-splitter")), true, "Reopening returns focus to restored splitter");

    // 3. Reading Width dialog styling, aria-valuetext, persistence, and backdrop click dismissal
    const rwBtn = page.locator("#dg-reading-width-control");
    const rwBtnBox = await rwBtn.boundingBox();
    assert(rwBtnBox.width >= 36 && rwBtnBox.height >= 36, "Desktop nav-tools button meets >= 36px target");
    await rwBtn.click();
    const dialogState = await page.evaluate(() => {
      const dialog = document.querySelector(".dg-rp-width-dialog");
      const slider = dialog.querySelector("input");
      const reset = dialog.querySelector(".dg-rp-width-reset");
      const done = dialog.querySelector("button[type=submit]");
      return {
        valuetext: slider.getAttribute("aria-valuetext"),
        resetBg: getComputedStyle(reset).backgroundColor,
        doneBg: getComputedStyle(done).backgroundColor,
        doneHeight: done.getBoundingClientRect().height
      };
    });
    assert.equal(dialogState.valuetext, "Full width");
    assert.notEqual(dialogState.resetBg, "rgb(239, 239, 239)", "Dialog reset button is themed in Dark mode");
    assert.notEqual(dialogState.doneBg, "rgb(239, 239, 239)", "Dialog submit button is themed in Dark mode");
    assert(dialogState.doneHeight >= 36, "Dialog button meets >= 36px height");

    await page.locator("#dg-reading-width").fill("640");
    assert.equal(await page.locator(".dg-rp-width-dialog output").textContent(), "640 px");
    assert.equal(await page.locator("#dg-reading-width").getAttribute("aria-valuetext"), "640 pixels");
    await page.locator('.dg-rp-width-dialog button[type="submit"]').click();
    assert((await page.locator("main.content").boundingBox()).width <= 641);
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains("dg-rp-active"));
    assert((await page.locator("main.content").boundingBox()).width <= 641);

    // Backdrop click dismissal
    await page.locator("#dg-reading-width-control").click();
    assert.equal(await page.locator(".dg-rp-width-dialog").evaluate(d => d.open), true);
    await page.mouse.click(10, 10);
    assert.equal(await page.locator(".dg-rp-width-dialog").evaluate(d => d.open), false, "Clicking dialog backdrop closes it");

    // 4. @media print isolation (1600px and 1200px)
    await page.emulateMedia({ media: "print" });
    const print1600 = await page.evaluate(() => ({
      width: getComputedStyle(document.querySelector("main.content")).width,
      splitterDisplay: getComputedStyle(document.querySelector(".dg-rp-left-splitter")).display
    }));
    assert.equal(print1600.splitterDisplay, "none");
    assert.notEqual(print1600.width, "640px", "Desktop reading width must not leak into print");
    await page.setViewportSize({ width: 1200, height: 900 });
    const print1200 = await page.evaluate(() => getComputedStyle(document.querySelector("main.content")).maxWidth);
    assert.notEqual(print1200, "min(640px, calc(100% - 32px))", "Compact reading width must not leak into print");
    await page.emulateMedia({ media: "screen" });

    // 5. Mobile 375px touch target & clipped-width status note
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(80);
    const mobileBtnBox = await page.locator("#dg-reading-width-control").boundingBox();
    assert(mobileBtnBox.width >= 44 && mobileBtnBox.height >= 44, "Mobile fallback button meets >= 44px touch target");
    await page.locator("#dg-reading-width-control").click();
    const noteText = await page.locator(".dg-rp-width-note").textContent();
    assert(noteText.includes("wider screens"), "Mobile dialog explains width applies on wider screens: " + noteText);
    await page.locator('.dg-rp-width-dialog button[type="submit"]').click();

    // 6. Real CDP touch drag-to-collapse + reversible reopen + final release
    await page.setViewportSize({ width: 1600, height: 900 });
    await page.evaluate(() => localStorage.clear());
    await page.reload();
    await page.waitForFunction(() => document.body.classList.contains("dg-rp-active"));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 260, y: 300, id: 1 }] });
    await page.waitForTimeout(30);
    const activeFlags = await page.evaluate(() => ({
      left: document.querySelector(".dg-rp-left-splitter")?.classList.contains("dg-rp-splitter-active"),
      right: document.querySelector(".dg-rp-right-splitter")?.classList.contains("dg-rp-splitter-active")
    }));
    assert.equal(activeFlags.left, true);
    assert.equal(activeFlags.right, false, "Opposite splitter is not highlighted during drag");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 160, y: 300, id: 1 }] });
    await page.waitForTimeout(50);
    const midTouch = await page.evaluate(() => ({
      closed: document.body.classList.contains("dg-rp-left-closed"),
      dragging: document.body.classList.contains("dg-rp-dragging"),
      connected: !!document.querySelector(".dg-rp-left-splitter")
    }));
    assert.equal(midTouch.closed, true);
    assert.equal(midTouch.dragging, true);
    assert.equal(midTouch.connected, true, "Touch target stays connected during collapse");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 300, y: 300, id: 1 }] });
    await page.waitForTimeout(50);
    assert.equal(await page.evaluate(() => document.body.classList.contains("dg-rp-left-closed")), false, "Touch reverse reopens collapsed pane");
    await cdp.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 160, y: 300, id: 1 }] });
    await page.waitForTimeout(50);
    await cdp.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await page.waitForTimeout(50);
    const afterTouch = await page.evaluate(() => ({
      closed: document.body.classList.contains("dg-rp-left-closed"),
      dragging: document.body.classList.contains("dg-rp-dragging"),
      splitterCount: document.querySelectorAll(".dg-rp-left-splitter").length,
      storedClosed: localStorage.getItem("dgResizablePanes.leftClosed")
    }));
    assert.equal(afterTouch.closed, true);
    assert.equal(afterTouch.dragging, false, "Touch release clears dragging state");
    assert.equal(afterTouch.splitterCount, 0, "Collapsed splitter removed after touchEnd");
    assert.equal(afterTouch.storedClosed, "true");

    // 7. Note Lock hidden sidebar + ancestor display:none + dg:note-unlocked footer restoration
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/?locked=1");
    await page.waitForTimeout(100);
    const lockedState = await page.evaluate(() => ({
      navDisplay: getComputedStyle(document.querySelector(".filetree-wrapper")).display,
      rightManaged: document.body.classList.contains("dg-rp-right-managed"),
      splitters: document.querySelectorAll(".dg-rp-splitter").length,
      fallback: document.querySelector(".dg-nav-tools-footer")?.classList.contains("dg-nav-tools-fallback")
    }));
    assert.equal(lockedState.navDisplay, "none", "Locked sidebar is never forced visible");
    assert.equal(lockedState.rightManaged, false, "Ancestor display:none prevents ghost right pane");
    assert.equal(lockedState.splitters, 0);
    assert.equal(lockedState.fallback, true);
    await page.evaluate(() => {
      document.documentElement.classList.remove("dg-note-locked");
      document.dispatchEvent(new CustomEvent("dg:note-unlocked"));
    });
    await page.waitForTimeout(80);
    const unlockedState = await page.evaluate(() => ({
      navDisplay: getComputedStyle(document.querySelector(".filetree-wrapper")).display,
      rightManaged: document.body.classList.contains("dg-rp-right-managed"),
      splitters: document.querySelectorAll(".dg-rp-splitter").length,
      fallback: document.querySelector(".dg-nav-tools-footer")?.classList.contains("dg-nav-tools-fallback")
    }));
    assert.equal(unlockedState.navDisplay, "flex");
    assert.equal(unlockedState.rightManaged, true);
    assert.equal(unlockedState.splitters, 2);
    assert.equal(unlockedState.fallback, false, "nav-tools footer returns to sidebar on unlock");

    // 8. Unclamped localStorage noteWidth is safely clamped to 480px
    await page.evaluate(() => localStorage.setItem("dgResizablePanes.noteWidth", "1"));
    await page.goto(base);
    await page.waitForFunction(() => document.body.classList.contains("dg-rp-active"));
    assert((await page.locator("main.content").boundingBox()).width >= 479, "Tiny persisted noteWidth is clamped to 480px");

    // 9. Repeat initialization + responsive overflow safety
    for (const file of manifest.scripts || []) await page.addScriptTag({ url: base + "/" + file });
    assert(await page.locator(".dg-nav-tools-footer").count() <= 1);
    for (const width of [1100, 390]) {
      await page.setViewportSize({ width, height: 844 }); await page.waitForTimeout(80);
      assert.equal(await page.locator(".dg-rp-right-splitter").count(), 0);
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth > innerWidth + 1), false, "Horizontal overflow at " + width);
    }

    // 10. Page-panel geometry + mouse drag over embedded PDF iframe
    await page.evaluate(() => localStorage.clear());
    async function checkPanelGeometry() {
      const geometry = await page.evaluate(() => {
        const main = document.querySelector("main.content"), panel = document.querySelector("#page-panel"), pdf = document.querySelector(".pdf-embed");
        const box = el => el && ({ left: el.getBoundingClientRect().left, right: el.getBoundingClientRect().right, width: el.getBoundingClientRect().width });
        const text = [];
        for (const el of document.querySelectorAll(".backlink-title,.no-backlinks-message,.backlink-card a")) {
          const range = document.createRange(); range.selectNodeContents(el);
          for (const rect of range.getClientRects()) text.push({ left: rect.left, right: rect.right });
        }
        return { main: box(main), panel: box(panel), pdf: box(pdf), text, gap: parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--dg-rp-gap")), nested: getComputedStyle(document.querySelector("#embedded-content")).width, container: box(document.querySelector("#page-panel .sidebar-container")), overflow: document.querySelector("#page-panel .sidebar-container")?.scrollWidth - document.querySelector("#page-panel .sidebar-container")?.clientWidth };
      });
      assert.equal(geometry.nested, "73px", "Nested .content must not inherit main geometry");
      if (geometry.panel) {
        assert(geometry.main.right <= geometry.panel.left - geometry.gap + 1, "Main ends before managed panel gap: " + JSON.stringify(geometry));
        assert(geometry.container.left >= geometry.panel.left - 1 && geometry.container.right <= geometry.panel.right + 1, "Sidebar container fits selected pane");
        assert(geometry.overflow <= 1, "No clipping or horizontal overflow disguises bad containment");
        for (const rect of geometry.text) assert(rect.left >= geometry.panel.left - 1 && rect.right <= geometry.panel.right + 1, "Backlink text stays in its allocated pane");
      }
      if (geometry.pdf) assert(geometry.pdf.left >= geometry.main.left - 1 && geometry.pdf.right <= geometry.main.right + 1, "PDF stays inside main, not under panel");
      return geometry;
    }

    await page.setViewportSize({ width: 1600, height: 900 });
    await page.goto(base + "/?panelCase=pdf-backlinks");
    await page.waitForFunction(() => document.body.classList.contains("dg-rp-active"));
    await page.mouse.move(260, 200);
    await page.mouse.down();
    await page.mouse.move(380, 200, { steps: 4 });
    await page.waitForTimeout(50);
    const duringIframeDrag = await page.evaluate(() => ({
      dragging: document.body.classList.contains("dg-rp-dragging"),
      iframePe: getComputedStyle(document.querySelector("iframe")).pointerEvents,
      leftWidth: getComputedStyle(document.documentElement).getPropertyValue("--dg-rp-left-width").trim()
    }));
    assert.equal(duringIframeDrag.dragging, true);
    assert.equal(duringIframeDrag.iframePe, "none", "Iframe pointer-events disabled during drag");
    assert.equal(duringIframeDrag.leftWidth, "380px", "Drag continues smoothly over embedded PDF iframe");
    await page.mouse.up();
    await page.waitForTimeout(30);
    assert.equal(await page.evaluate(() => document.body.classList.contains("dg-rp-dragging")), false, "Releasing over iframe clears dragging state");
    await page.evaluate(() => localStorage.clear());

    for (const kind of ["compact", "pdf-backlinks", "markdown-backlinks", "pdf-toc", "toc-only", "graph-backlinks", "no-panel"]) {
      await page.setViewportSize({ width: 1600, height: 900 });
      await page.goto(base + "/?panelCase=" + kind);
      await page.waitForFunction(() => document.body.classList.contains("dg-rp-active"));
      assert.equal(await page.locator(".toc-container").count(), ["pdf-toc", "toc-only"].includes(kind) ? 1 : 0);
      if (kind !== "no-panel") assert.equal(await page.locator(".sidebar-container").evaluate(el => getComputedStyle(el).paddingLeft), ["pdf-toc", "toc-only"].includes(kind) ? process.env.DG_TOC_SETTINGS_DIR ? "36px" : peers.some(p => p.manifest.id === "toc-settings") ? "20px" : "0px" : "0px", "Only TOC Settings owns desktop TOC buffer");
      const widths = ["compact", "pdf-backlinks"].includes(kind) ? [1600, 1401, 1400, 1200, 1001, 1000, 390] : [1600, 1200];
      for (const width of widths) {
        await page.setViewportSize({ width, height: 900 }); await page.waitForTimeout(width <= 1400 ? 300 : 80);
        await page.evaluate(() => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve))));
        if (width > 1400) {
          await checkPanelGeometry();
          assert.equal(await page.locator(".dg-rp-right-splitter").count(), kind === "no-panel" ? 0 : 1);
        } else {
          if (width > 1000) {
            const rects = await page.evaluate(() => { const m = document.querySelector("main.content").getBoundingClientRect(), n = document.querySelector(".filetree-sidebar").getBoundingClientRect(); return { left: m.left, right: m.right, navRight: n.right }; });
            assert(rects.left >= rects.navRight + 19, "Compact note clears the visible file browser");
            assert(rects.right <= width, "Compact note fits remaining viewport");
          }
          assert.equal(await page.locator(".dg-rp-splitter").count(), 0);
          assert.equal(await page.locator("body").evaluate(el => el.classList.contains("dg-rp-active")), false);
          assert.equal(await page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue("--dg-rp-right-effective-width").trim()), "0px");
          if (kind !== "no-panel") {
            const panel = page.locator("#page-panel");
            const css = await panel.evaluate(el => { const s = getComputedStyle(el); return { direction: s.flexDirection, visibility: s.visibility, max: s.maxWidth, min: s.minWidth, transform: s.transform }; });
            assert.equal(css.direction, "column"); assert.equal(css.visibility, "hidden"); assert.equal(css.min, "0px"); assert.equal(css.max, width >= 760 ? "720px" : "none"); assert.notEqual(css.transform, "none");
            await page.locator(".page-panel-toggle").click(); await page.waitForTimeout(300);
            const opened = await panel.evaluate(el => ({ transform: getComputedStyle(el).transform, visibility: getComputedStyle(el).visibility, width: el.getBoundingClientRect().width, left: el.getBoundingClientRect().left }));
            assert.equal(opened.transform, "none"); assert.equal(opened.visibility, "visible"); assert(Math.abs(opened.width - Math.min(width, 720)) < 1, "Core sheet width is not a custom pane width");
            assert(Math.abs(opened.left - (width - opened.width) / 2) < 1);
            assert.equal(await page.locator(".sidebar-container").evaluate(el => getComputedStyle(el).paddingLeft), "20px", "Core sheet padding unchanged");
            await page.locator(".page-panel-close").click(); await page.waitForTimeout(300);
          }
        }
      }
    }

    await page.setViewportSize({ width: 1600, height: 900 }); await page.goto(base + "/?panelCase=pdf-backlinks");
    const right = page.locator(".dg-rp-right-splitter"); await right.focus(); await page.keyboard.press("Home"); await checkPanelGeometry();
    assert.equal(await right.getAttribute("aria-valuenow"), "200");
    await page.locator(".backlink-card").evaluate(el => { const link = document.createElement("a"); link.textContent = "https://example.com/" + "longpath".repeat(25); el.replaceChildren(link); });
    await checkPanelGeometry();
    await right.focus(); await page.keyboard.press("End"); await checkPanelGeometry();
    assert.equal(await right.getAttribute("aria-valuenow"), await right.getAttribute("aria-valuemax"));
    await page.locator("#dg-reading-width-control").click(); await page.locator("#dg-reading-width").fill("640"); await page.locator('.dg-rp-width-dialog button[type="submit"]').click();
    const limited = await checkPanelGeometry(); assert(limited.main.width <= 641);
    await right.focus(); await page.keyboard.press("Home"); await page.keyboard.press("ArrowRight");
    assert.equal(await page.locator(".dg-rp-restore-right").getAttribute("aria-label"), "Open page panel");
    await page.setViewportSize({ width: 1400, height: 900 }); await page.waitForTimeout(80); await page.locator(".page-panel-toggle").click(); await page.waitForTimeout(300);
    assert.equal(await page.locator("#page-panel").isVisible(), true, "Desktop collapsed state cannot hide the core sheet");
    await page.locator(".page-panel-close").click(); await page.setViewportSize({ width: 1600, height: 900 }); await page.waitForTimeout(80);
    await page.locator(".dg-rp-restore-right").click(); await checkPanelGeometry();
    await page.locator("#dg-reading-width-control").click(); await page.locator(".dg-rp-width-reset").click(); await page.locator('.dg-rp-width-dialog button[type="submit"]').click(); await checkPanelGeometry();

    await page.goto(base + "/?noNav");
    assert.equal(await page.locator(".dg-nav-tools-fallback").count(), 1);
    await page.goto(base + "/?canvas");
    assert.equal(await page.locator(".dg-rp-splitter").count(), 0);

    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
    await new Promise(resolve => server.close(resolve));
  }
});
