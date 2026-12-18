# Resizable Panes and Reading Width

Resizable Panes and Reading Width lets Digital Garden readers resize sidebars, collapse side panes, and set a custom line width for long notes.

![Resizable left navigation pane, right table of contents pane, and Reading width dialog in a Digital Garden](screenshot.png)

## Installation

This plugin requires a Digital Garden site with plugin support, using Obsidian Digital Garden under Settings, then Digital Garden, then Plugins, then Manage plugins, and a garden template that includes `src/helpers/pluginLoader.js`.

### Install in Obsidian

1. Open Settings, go to Digital Garden, then Plugins, then Manage plugins, and choose Browse and install.
2. Until the plugin appears in the community gallery, choose Install from GitHub and enter `koltensaccount/garden-plugin-resizable-panes`.
3. Save your settings and let your site rebuild. Installation copies plugin files only and requires no extra build scripts or dependencies on your garden.

### Install from a local clone

Run `npm run install:garden -- /path/to/your/garden` to copy the plugin files into `src/plugins/resizable-panes/` without overwriting saved settings.

## Usage

- **Drag dividers on wide screens.** Above `1400 px`, drag the divider beside the left file tree or right sidebar with a mouse or touch screen whenever the viewport fits your configured minimum pane widths, minimum content width, and gaps. Press `Escape` while dragging to cancel and restore the previous width.
- **Resize from the keyboard.** Tab to either divider and press `Left` or `Right` to move by `10 px`, hold `Shift` with an arrow key to move by `40 px`, press `Home` for the minimum pane width, or press `End` for the maximum pane width.
- **Collapse and reopen side panes.** Drag a pane down to its minimum width, or press an arrow key past the minimum, to collapse it. Slide back before releasing to cancel. Once collapsed, click or press `Enter` on the bottom-left or bottom-right reopen button to restore the pane and return focus to its divider.
- **Adjust reading width.** Click the Reading width button, marked `↔`, in the bottom of the left sidebar, or in the bottom-left corner when navigation is hidden, to set note line width between `480 px` and `1440 px` in `20 px` steps. Click Full width to reset. Preferred widths stay saved separately from temporary smaller-window limits.
- **Switch layout at 1400 px and below.** Digital Garden moves its right sidebar into a bottom sheet at `1400 px` and below, so drag dividers pause and standard layout controls take over. On screens from `1001` to `1400 px` with a visible left sidebar, notes stay clear of the navigation bar even if your theme centers content or you set a wide reading width. At `1000 px` and below, the standard mobile layout applies.
- **Keep canvas pages and Note Lock working.** Canvas pages stay untouched. When Note Lock unlocks a password-protected note, the plugin recalculates desktop right-pane space, sidebar footer placement, and compact navigation clearance.

## Settings

Configure these options in Obsidian under Settings, then Digital Garden, then Plugins, then Resizable Panes and Reading Width:

| Setting | Key | Default | What it controls |
| --- | --- | --- | --- |
| Enable resizable panes | `enabled` | `true` | Enables or disables both pane resizing and the Reading width control. |
| Default left pane width | `defaultLeftWidth` | `260 px` | Starting width of the left navigation pane. |
| Default right pane width | `defaultRightWidth` | `300 px` | Starting width of the right sidebar pane. |
| Minimum pane width | `minPaneWidth` | `200 px` | Smallest width a side pane can shrink to before collapsing. |
| Maximum pane viewport percent | `maxViewportPercent` | `40%` | Maximum share of viewport width any side pane may take, clamped between 5% and 80%. |
| Minimum content width | `mainMinWidth` | `560 px` | Minimum readable width reserved for the note body. |
| Content gap | `paneGap` | `24 px` | Space kept between side panes and the note body. |
| Remember resized widths | `persistWidths` | `true` | Saves visitor pane widths, collapsed state, and reading width in browser `localStorage`. |

## Compatibility, privacy, and accessibility

- **Share controls with companion plugins.** Works standalone or alongside TOC Settings, Reading Progress, Heading Folding, Appearance and Reading, Clean Print, and Note Lock. When multiple reading plugins are enabled, they share a single footer bar in the left sidebar, or a bottom-left bar if navigation is hidden.
- **Support assistive technology and touch.** Dividers expose separator roles, width bounds, and visible focus outlines. All controls include screen-reader labels, touch-sized hit targets, and `prefers-reduced-motion` support.
- **Leave printed output unchanged.** Custom screen widths, drag dividers, and toolbar buttons never affect printed pages.
- **Keep preferences local.** Stores up to 5 layout values in browser `localStorage`, covering left and right pane widths, collapsed state, and reading width. The plugin sets no cookies and makes no network requests. If browser storage is blocked or turned off in settings, defaults apply.

## FAQ

### Why do pane dividers disappear on a 13-inch laptop or zoomed browser?

Digital Garden switches its right sidebar into a bottom sheet at `1400 px` viewport width and below, including zoomed viewports at `1400 px` or narrower. Side-pane dragging activates above `1400 px` when the viewport fits your configured minimums, while your Reading width setting continues working from `1001` to `1400 px`.

### Does this collect visitor data or send requests anywhere?

No. Preferences stay in the visitor's browser `localStorage`, and you can turn persistence off with Remember resized widths.

### Does it affect Obsidian canvas pages or password-locked notes?

Canvas pages stay untouched. When Note Lock unlocks a protected page, desktop and compact pane geometry updates on unlock.

## Development

Development requires Node.js 22 or newer. Run `npm ci`, `npm run check`, and `npm test`. Tests use Node's test runner and Playwright with Chrome, Edge, or Playwright Chromium. Set `CHROME_PATH` to specify a browser binary. Continuous integration runs on Ubuntu with Chrome, and browser tests never open an operating system print dialog. Upstream integration and combination checks are recorded in `VALIDATION.md`.

## License

MIT, copyright 2026 koltensaccount.
