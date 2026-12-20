# TRIBE • River Camp

[Download TRIBE.html](https://github.com/Northcoded/tribe/raw/refs/heads/main/TRIBE.html) and open it in a WebGL2 browser. The game runs offline. Restart clears the current session.

## 01 • First Flame

Click wood bundles or use Gather three times. Light the fire when the last bundle arrives. A second villager follows the smoke. Drag to orbit and scroll to zoom.

## 02 • River Camp

Both villagers start selected. Press **G** to send them for wood. They reserve separate bundles and keep collecting until the clearing is empty. Stop cancels gathering. Anyone carrying wood finishes the delivery first.

Select an idle villager, press **B**, then click a green site to spend three wood and start construction. Red means the site is blocked. Keep clear of the river, hearth, wood, huts and villagers. Build two homes to complete this prototype.

| Control | Action |
| --- | --- |
| Click a villager / Shift-click | Select / toggle selection |
| Left drag / Space | Box select / select both |
| Right-click ground | Move selected workers |
| Click a bundle | Start gathering there |
| Escape or right-click during placement | Cancel placement |
| Middle drag / scroll | Orbit / zoom |

The campfire is visual. Havoc, persistent saves and further ages remain future work.

## Development

Use Node 22 or newer. Run `npm ci` and `npm run build` to regenerate TRIBE.html from game.ts and shell.html. Commit source and build together.

For the optional logic smoke test install Python Playwright and its Chromium browser, then run `python smoke.py`. Set CHROMIUM_PATH to use an existing browser executable. The test advances time manually and skips GPU draws. It checks delivery, stopping, group orders, cancellation, invalid sites, construction and wood balances.
