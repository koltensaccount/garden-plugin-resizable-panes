# Resizable Panes & Reading Width

Let readers drag your Digital Garden's sidebars to any comfortable width, collapse panels out of the way, and dial in an ideal reading width for long notes.

![Resizable left navigation pane, right TOC pane, and Reading width dialog in a Digital Garden](screenshot.png)

## Installation

**Requirements:** A Digital Garden site built with plugin support (Obsidian Digital Garden with **Settings > Digital Garden > Plugins > Manage plugins**, and a garden template that includes `src/helpers/pluginLoader.js`).

1. **In Obsidian (recommended):** Open **Settings > Digital Garden > Plugins > Manage plugins > Browse & install**. Until listed in the community gallery, choose **Install from GitHub** and enter `koltensaccount/garden-plugin-resizable-panes`. Installation copies plugin files only; no build scripts or extra dependencies need to run on your garden. Save settings and let your site rebuild.
2. **From a local clone (optional):** Run `npm run install:garden -- /path/to/your/garden` to copy the plugin files into `src/plugins/resizable-panes/` without overwriting your saved settings.

## Usage

- **Drag to resize (desktop above 1400 px):** Drag the divider next to the left file tree or right sidebar with a mouse or touch screen. Resizing activates above `1400 px` whenever the viewport is wide enough to satisfy your configured minimum pane widths, minimum content width, and gaps. Press `Escape` while dragging to cancel and restore the previous width.
- **Keyboard shortcuts:** Tab to either divider and press `Left` or `Right` arrows to resize by `10 px` (`Shift`+Arrow for `40 px`), `Home` to jump to the minimum pane width, or `End` to jump to the maximum pane width.
- **Collapse and reopen:** Drag a pane to its minimum width (or press an arrow key below minimum) to collapse it out of the way. While dragging, slide back out before releasing to cancel; once collapsed, click or press Enter on the bottom-left or bottom-right reopen button to restore the pane and return focus to its divider.
- **Reading width control:** Click the **Reading width** (`↔`) button at the bottom of the left sidebar (or in the bottom-left corner when navigation is hidden) to adjust note line width between `480 px` and `1440 px` in `20 px` steps, or click **Full width** to reset. Your preferred widths stay saved separately from temporary smaller-window limits.
- **Tablets, small laptops, and mobile (`1400 px` and under):** Digital Garden switches its right sidebar into a bottom sheet at `1400 px` and below, so drag dividers pause automatically and standard layout controls take over. On `1001-1400 px` screens with a visible left sidebar, notes stay clear of the navigation bar even if your theme centers content or you set a wide reading width. On `1000 px` and below, standard mobile layout applies.
- **Canvas and Note Lock support:** Canvas pages are left unchanged. If you use Note Lock, unlocking a password-protected note automatically recalculates desktop right-pane space, sidebar footer placement, and compact navigation clearance.

## Settings

Configure these in Obsidian under **Settings > Digital Garden > Plugins > Resizable Panes & Reading Width**:

| Setting | Key | Default | What it controls |
| --- | --- | --- | --- |
| Enable resizable panes | `enabled` | `true` | Enables or disables both pane resizing and the Reading width control. |
| Default left pane width | `defaultLeftWidth` | `260 px` | Starting width of the left navigation pane. |
| Default right pane width | `defaultRightWidth` | `300 px` | Starting width of the right sidebar pane. |
| Minimum pane width | `minPaneWidth` | `200 px` | Smallest width a side pane can shrink to before collapsing. |
| Maximum pane viewport percent | `maxViewportPercent` | `40%` | Maximum share of viewport width any side pane may take (clamped between 5% and 80%). |
| Minimum content width | `mainMinWidth` | `560 px` | Minimum readable width always reserved for the note body. |
| Content gap | `paneGap` | `24 px` | Space preserved between side panes and the note body. |
| Remember resized widths | `persistWidths` | `true` | Saves visitor pane widths, collapsed state, and reading width in browser storage (`localStorage`). |

## Compatibility, Privacy & Accessibility

- **Works standalone or with other Digital Garden plugins:** Compatible with TOC Settings, Reading Progress, Heading Folding, Appearance & Reading Controls, Clean Print, and Note Lock. When multiple reading controls are enabled, they share a single footer bar in the left sidebar (or a compact bottom-left bar if navigation is hidden).
- **Accessible by default:** Dividers expose separator roles, width bounds, and visible focus indicators; all controls include screen-reader labels, comfortable touch targets, and reduced-motion support.
- **Print-safe:** Custom screen widths, drag dividers, and toolbar buttons never affect printed pages.
- **Privacy and browser storage:** Stores up to five layout preferences in the visitor's browser (`localStorage`: left/right pane widths, collapsed state, and reading width). No cookies or network requests are used, and if browser storage is blocked or disabled in plugin settings, the plugin falls back safely to defaults.

## FAQ

- **Why do pane dividers disappear on my 13-inch laptop or zoomed browser?**
  Digital Garden switches its right sidebar into a bottom sheet at `1400 px` viewport width and below (including zoomed screens whose effective width is `<= 1400 px`). Side-pane dragging activates above `1400 px` (provided the screen fits your configured minimums), while your Reading width setting continues working on compact desktop screens (`1001-1400 px`).
- **Does this collect visitor data or send requests anywhere?**
  No. Preferences are stored strictly in the visitor's browser (`localStorage`), and you can disable persistence completely via **Remember resized widths**.
- **Does it affect Obsidian Canvas pages or password-locked notes?**
  Canvas pages are untouched. When Note Lock unlocks a protected page, desktop and compact pane geometry updates automatically.

## Development

Node 22+; run `npm ci`, `npm run check`, and `npm test`. Tests use Node's test runner and Playwright with an automatically discovered Chrome, Edge, or Playwright Chromium binary (`CHROME_PATH` overrides discovery). CI runs on Ubuntu with Chrome. Browser tests never invoke an OS print dialog. Real upstream integration and combination checks are documented in `VALIDATION.md`.

## License

MIT, copyright 2026 koltensaccount.
