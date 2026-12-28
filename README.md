# Terrain Portrait

**Live: https://terrain-portrait-ten.vercel.app**

![The pull: a copper relief of Giewont is pressed into a print](docs/pull.gif)

Pick a place and a moment, turn its relief on a copper plate, and pull a one-of-one print of thin ridge lines. The lines are cut across your line of sight, so every angle is a different portrait, and their weight comes from the real sun of the moment you chose: heavy in shadow, breaking into dashes and then bare paper in full light.

![Finished print of Giewont](docs/hero.png)

## What it does

- **The pull.** A roller presses the 3D relief flat into the print. Skippable, replayable, and hand-crankable both ways with the press wheel.
- **Compose in 3D.** Turn, tilt, zoom and set the relief height. The frame on the plate shows exactly what prints.
- **Real light.** Date and hour are local to the place; drag the sun along the day's curve. Night moments use the nearest usable light and the caption says so.
- **Any ground.** Search, coordinates, a one-ink index map, or four bundled starting places.
- **Two techniques.** Engraving (Prussian ink, plate mark) and cyanotype (paper-white lines on brushed blue).
- **Real exports.** A3 PNG at 300 dpi, and a stroke-only SVG in millimetres for pen plotters with hidden lines truly removed.
- **Diptych.** Two places on one sheet, the same ground width, in the same scale or each in its own.
- Works on phones, with the keyboard (arrows turn and tilt, `+`/`-` zoom, Enter pulls) and with reduced motion.

## Tech

Vite, React 19 and TypeScript. three.js with React Three Fiber for the copper; Canvas 2D for the print; GSAP for the pull; SunCalc 2, Luxon and tz-lookup for the sun; MapLibre GL for the index sheet; opentype.js so lettering becomes paths; Comlink for the export worker. No backend and no API keys.

## How it was built

Built by an AI agent pipeline: idea, research, design, brief, build, QA. The [design direction](docs/design-direction.md) and [build brief](docs/build-brief.md) are included.

How the print is made:

1. Heights are decoded from Terrarium tiles and resampled on a local metric grid, so two places can share one true scale.
2. Cast shadows are swept across the heightfield away from the sun, once, and shared by the copper and the print.
3. Profiles are cut perpendicular to the camera heading and hidden parts removed front to back with a floating horizon.
4. Each visible run becomes a filled ribbon whose width follows the light. Screen, PNG and SVG all come from that one geometry, in millimetres.

The camera is orthographic, so a ground column is a screen column. That keeps the relief and the print pixel-aligned at the roller line, and the "flattening" is just a wipe.

Choices that differ from the brief:

- Orthographic camera in place of a long lens.
- Geometry and shadows run on the main thread (a few tens of milliseconds); only the PNG export runs in a worker.
- Vite 6, because the build machine ran a Node version Vite 8 does not support.
- Screen and export use the same line count (fewer for flat country and diptychs), so the proof is what you get.

Limits:

- Only loaded terrain (the plate plus a 12% margin on each side) casts shadows, so a far peak cannot shade the frame.
- Sea and ground at or below sea level print as bare paper with a few lines. Inland lakes appear as calm lines.
- Elevation and search services are free and without uptime guarantees. The four starting places are bundled and do not need them. When Photon refuses a request, search falls back to Open-Meteo, which knows towns better than peaks.
- Riso, sound, shareable links and a pen-drawing replay are not in this release.

## Data and credits

- Terrain: [© Mapterhorn](https://mapterhorn.com/attribution). Starting places: GUGiK (Poland), DMR 5.0 (Slovakia), swissALTI3D (swisstopo), Regione Valle d'Aosta, Copernicus GLO-30.
- Fallback terrain: [AWS Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) ([attribution](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)). Europe terrain data produced using Copernicus data and information funded by the European Union - EU-DEM layers.
- Search: [Photon](https://photon.komoot.io) with [Open-Meteo](https://open-meteo.com) geocoding as fallback. Index map: [OpenFreeMap](https://openfreemap.org), OpenMapTiles, © OpenStreetMap contributors.
- Fonts: Besley, Schibsted Grotesk, Over the Rainbow (SIL OFL).

Lineage: stacked profiles became famous through Harold Craft's 1970 plot of pulsar CP 1919, and drawing terrain that way on the web owes a lot to [anvaka's peak-map](https://github.com/anvaka/peak-map).

## Run locally

Needs Node 20 or newer.

```bash
npm install
npm run dev       # http://localhost:5199
npm run build
npm run presets   # rebuild the bundled height grids from tiles
```

Code: MIT. Terrain data keeps the licences of its sources.
