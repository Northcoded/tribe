# TRIBE • First Flame

A browser RTS prototype about founding a tribe. Download [TRIBE.html](./TRIBE.html) using GitHub's Download raw file button and open it locally in a WebGL2 browser. All assets are generated locally.

Gather three wood bundles, light the stone hearth and wait for a second person to arrive. The prototype ends there.

- Click the clearing to walk or a marked bundle to collect it. Gather chooses the nearest available bundle.
- Click Light fire or the stone circle once you have three bundles.
- Drag to orbit, scroll to zoom, switch the lighting with Sunset and reload with Restart.

## Development

Use Node 22 or newer. Run `npm ci` and `npm run build` to regenerate the standalone HTML from game.ts and shell.html. Keep the built file in sync when changing the source.

Three.js renders a seeded valley, animated river and procedural characters. The campfire is a visual effect. Havoc, resource consumption, construction and save games are future work.
