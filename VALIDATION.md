# Validation

## Version 1.1.5 Compact Navigation Clearance & Audit Hardening

2026-12-05: `npm run check` and `npm test` pass with zero failures in headless Chromium without requiring `CHROME_PATH` to be set manually. Focused unit and browser regressions verify:

- Touch drag-to-collapse keeps the active touch target connected until release so reversible drag-to-reopen works without wedging drag state.
- Mouse dragging over embedded PDF iframes disables iframe pointer capture during active drags, ends cleanly on release or `Escape`, and avoids highlighting untouched splitters.
- `@media print` isolation prevents desktop pane geometry and saved reading widths from leaking into printed pages.
- Note Lock hidden sidebars (`display: none !important`) and hidden ancestor panels stay hidden without rendering ghost splitters; `dg:note-unlocked` restores both pane geometry and sidebar footer placement.
- Keyboard focus moves to the restore button on collapse and returns to the restored divider on reopen.
- Persisted `noteWidth` values are clamped to `480-1440 px`, and `templates/config.njk` emits escaped JSON inside `<script type="application/json">`.
- Reading width dialog controls, touch target sizes (`>= 36 px` desktop, `>= 44 px` mobile/restore), coarse-pointer splitter hit areas, and focus-visible states match both Light and Dark themes.

2026-10-14: Verified compact navigation clearance from padded fixed navigation sidebars across 1400, 1200, and 1001 px viewports, desktop/mobile boundary transitions (1600, 1401, 1000, and 390 px), native sheet toggling, PDF/backlink containment, keyboard resizing, reading-width persistence, and reversible collapse. The focused browser suite also passed with TOC Settings (Wide spacing) and with current public runtime scripts/styles for all seven suite plugins loaded together (Resizable Panes, TOC Settings, Reading Progress, Heading Folding, Appearance & Reading Controls, Clean Print, and Note Lock on unlocked note fixtures with default peer settings). No uncaught page errors occurred.

## Version 1.1.4 Unlock Handoff

2026-10-09: Added a focused regression reproducing a panel hidden by Note Lock until after startup timers complete. Listening to Note Lock's `dg:note-unlocked` document event batches layout recalculation on the next animation frame without observing body/root writes, restoring right-pane allocation (0 px to 300 px), the right splitter, and the configured 24 px content gap.

## Version 1.1.3 Zero-Height Column-Flex Panel Support

Desktop allocation checks panel presence and rendered display at the 1400 px boundary rather than positive measured height or flex direction. A unit regression covers a zero-height, column-flex desktop panel with visible overflowing children.

## Version 1.1.2 Page-Panel Regression

Validated on 2026-10-08 on Node 22.23.3 and Google Chrome 154 (Playwright). The browser harness covers an embedded PDF iframe with backlinks and no TOC at 1600, 1401, 1400, 1200, 1001, 1000, and 390 px, plus Markdown/backlinks without TOC, PDF/TOC/backlinks, TOC only, graph/backlinks, and no page panel. Desktop assertions verify main/panel/PDF rectangles, the configured 24 px gap, backlink text containment, zero sidebar horizontal overflow, nested `.content` isolation (remaining at its own 73 px width), and native bottom-sheet geometry at `<= 1400 px`.

Tests also passed against the complete compiled `digital-garden-base.scss` from upstream Digital Garden commit `80a33ffa6cb198ecf733e5944b4a60510970e3b0` and alongside TOC Settings 1.1.0 (preserving native zero left padding on no-TOC pages, 36 px desktop buffer on TOC pages, and 20 px sheet padding).

## Initial Upstream Integration

Initial release validation used upstream Digital Garden commit `80a33ffa6cb198ecf733e5944b4a60510970e3b0` and registry commit `ed1b497a4cd584721edf51e7c1a3ef9481229818`. Each of the six reading/layout plugins (Resizable Panes, TOC Settings, Reading Progress, Heading Folding, Appearance & Reading Controls, and Clean Print) was installed and built individually on Node 22 (Note Lock was added to combined fixture checks in v1.1.5). No core source modifications were required.

Every nonempty subset of the six reading/layout plugins (63 combinations) was browser-tested against the compiled upstream page at 1800, 1100, and 390 px widths, covering responsive overflow, native right-sheet compatibility, single footer ownership, repeated initialization, folded-target navigation, and print visibility. Six initialization-order permutations of Appearance & Reading Controls, Clean Print, and Resizable Panes passed. Eight stress scenarios (left-only, right-only, no panes, both collapsed, reversible mouse snap, synthetic touch events, Canvas pages, and no headings) passed with zero console or uncaught page errors.

## Screenshot

`screenshot.png` is captured from a live Chromium render of the plugin's actual stylesheets and runtime scripts on a synthetic demonstration Digital Garden note.

## Limits

Chromium and Edge were exercised in automated tests, not Firefox, Safari/WebKit, or physical touch hardware. Native OS print preview dialogs and live password-entry flows were not exercised (print styles were verified via Playwright print-media emulation). The Reading width control uses the native HTML `dialog` element and existing Digital Garden theme variables (`--background-primary`, `--background-secondary`, `--text-normal`, `--text-muted`, `--interactive-accent`). Custom themes that replace `.filetree-wrapper`, `#page-panel`, or `main.content` markup, or replace page reloads with client-side SPA routing, may require integration adjustments.
