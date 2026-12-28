# Design direction: Portret terenu (Terrain Portrait)

## Concept
**The land is the printing plate.** A small intaglio workshop seen from above: your place rises as a copper relief on the press bed, the light of your chosen hour rakes across it, you turn the wheel, and the roller presses the mountain flat into a one-of-one print.

Why this is not another ridgeline generator (Peak Map, `ridge_map` and Joy Division-style clones):

| Genre default | This app |
|---|---|
| Draw a rectangle on a map | Compose a view, like a photographer |
| Fixed horizontal north-up profiles | Profiles are cut across *your* line of sight, so every angle is a new portrait |
| Uniform white lines on black | Line weight is sculpted by the real sun of a real moment |
| SVG appears instantly | A physical press pulls a proof on paper |
| Chart plus download button | A signed print with plate mark, pencil title and blind stamp |

Rule for every decision: if it could not exist in a print workshop, leave it out. Do not build a skeuomorphic room (no wood desk, coffee mug or scattered tools). The only objects are **bed, plate, roller, wheel, paper, pencil and light**.

## Signature moment: "The pull"
It plays automatically on first load, using a bundled heightmap (Giewont, Tatras, seen from the north, at a fixed date and hour) so it never waits on the network.

| Time | Frame |
|---|---|
| 0.0 s | Full-bleed press bed, dark grey-green steel, seen at about 50 degrees. A copper plate sits in the middle with the massif standing out of it in relief. The light is flat and dim. |
| 0.0-1.2 s | The sun comes up to the chosen hour. A raking light sweeps the copper, real cast shadows fall into the valleys, and highlights run along the ridges. |
| 1.2-2.0 s | The camera eases to the print framing. A sheet of damp cotton paper drops over the plate and settles, showing a faint ghost of the relief through it. |
| 2.0-3.6 s | The wheel at the right edge turns. A heavy steel roller crosses the bed from left to right. Ahead of it the paper still bulges with the mountain. Behind it the paper is flat. |
| 3.6-4.6 s | The sheet peels back from the lower corner and turns over to face you: fine Prussian-ink ridge lines, dense in the shadows and bare paper in the light, inside a crisp embossed plate mark. |
| 4.6-5.6 s | A pencil writes "Giewont" under the plate mark, then the date and hour. A round blind stamp presses in. One button appears: **Make yours**. |

- Any click or key skips to the finished print. Play it once per session; a small "Pull again" control replays it.
- When the visitor later presses **Pull the print**, the same choreography runs on their view (2.0 to 5.6 s). They can also drag the wheel and scrub the roller by hand, forwards and back. This hand crank is the screen-recordable bit.

### How to build it (cheap, one session)
1. The poster is the **screen projection of the 3D view**. Slice the heightfield with 90-180 vertical planes perpendicular to the camera's ground heading, project each profile, and remove hidden lines front to back with a floating horizon (max y per x column). The same polylines feed Canvas and SVG.
2. Because relief and lines share screen positions, "flattening" is a **wipe at the roller's x position**: the WebGL relief on one side, the 2D print on the other, both clipped to the same coordinate. No vertex morph is needed.
3. The paper bulge is a narrow shading gradient ahead of the roller, plus a 2-3 px displacement.
4. The peel is a CSS 3D rotation with a moving gradient shadow. Do not write a page-curl shader.

## References
- https://github.com/sunjaxx/peak-map (fork of the genre leader, Peak Map): what to stand apart from. Borrow only the directness of picking any place on Earth.
- https://pypi.org/project/ridge_map (`ridge_map`): the standard genre look. Our output must never be mistakable for it.
- https://www.metmuseum.org/perspectives/materials-and-techniques-printmaking-engraving : ink sits in cut lines and the press leaves the plate's outline in the paper. Model both.
- https://www.gvsu.edu/artmuseum/learning-resource-glossary-of-printmaking-terms-105 : print margin conventions (number lower left, blind stamp or "chop", proofs). Source of the signature layout.
- https://www.swisstopo.admin.ch/en/long-live-the-copper-plates and https://www.swisstopo.admin.ch/en/dufour-map : hand-engraved copper relief maps with light-dependent hachures. Source of the line-tone logic and the copper material.
- https://en.wikipedia.org/wiki/Topographic_Map_of_Switzerland : the Dufour sheets use north-west light, which is our default when no moment is chosen.
- https://tympanus.net/codrops/2026/12/03/procedural-organic-texture/ : ink hatching and grain in a shader, for technique ideas only.

## Typography
All three are on Google Fonts and serve extended Latin (required for place names). Self-host them, so canvas and SVG export never fall back.

- **Display and poster typesetting: Besley** (Clarendon, as lettered on old survey sheets). 800 for app headings, 400 for poster captions, italic 400 for place descriptions.
- **UI: Schibsted Grotesk**, 400 and 600. Tabular figures for time, date and coordinates.
- **Pencil only: Over the Rainbow.** Used solely for what a printmaker writes by hand: title, edition mark, date. Never for buttons or labels.
- Scale (px, ratio 1.25): 13, 16, 20, 25, 31, 49. The headline on the first interactive screen is 49 desktop and 31 mobile.
- Sentence case everywhere. No all-caps eyebrows, no monospace, no letter-spaced labels.
- Pencil text: colour `--graphite` at 90% with a grain mask. It reveals left to right with a soft-edged mask over 900 ms.
- Poster title size scales with the sheet (title cap height about 1.8% of sheet height).

## Color tokens
```css
:root {
  /* room and press */
  --bed:        #3F4A49;  /* press bed, grey-green steel */
  --bed-deep:   #2C3535;  /* control rail, drawers */
  --steel-hi:   #9AA6A3;  /* roller highlight, wheel rim */
  --chalk:      #EEF0EA;  /* text on bed: 8.0:1 */
  --chalk-soft: #C3CCC8;  /* secondary text on bed: 5.6:1 */
  /* paper and ink (cool white rag, deliberately not cream) */
  --rag:        #EDEEE8;
  --rag-shade:  #D6D9D2;
  --ink:        #14283F;  /* Prussian black on rag: 12.8:1 */
  --graphite:   #55595C;  /* pencil on rag: 6.1:1 */
  /* plate and light */
  --copper:     #B5744A;  /* material only, always lit and brushed, never a flat UI fill */
  --copper-hi:  #E9B38A;
  --sun:        #F0B45A;  /* sun handle and focus ring on bed: 5.0:1 */
  --error:      #9E2B25;  /* on rag: 6.4:1 */
  /* other techniques */
  --cyano:      #14406B;  /* rag on cyano: 9.1:1 */
  --riso-blue:  #2F4FA8;
  --riso-pink:  #E5517A;  /* artwork only, never text */
}
```
- Primary button: a rag-coloured slip with ink text and 2px corners. On press it sinks 2px and gains a plate-mark inset.
- Selected state: an inset (debossed) shadow plus a small ink thumbprint mark, not a colour fill alone.

## Texture, materials and 3D
- **Three.js / React Three Fiber** only for the relief. Heightfield about 256x256 (128 on low-end devices). The print is Canvas 2D.
- **Copper plate:** `MeshStandardMaterial`, metalness 0.85, roughness 0.38, anisotropic brush streaks from a generated roughness map, and a small procedural studio environment. Engraved lines appear faintly on the copper as a preview of the print.
- **Plate edges:** a 45 degree bevel that catches the light.
- **Light:** one directional light driven by the real sun azimuth and altitude (SunCalc or equivalent). Colour is warm (#FFB878) near the horizon and neutral (#F6F5F0) at noon. Ambient stays low so relief reads. Cast shadows are computed on the heightfield and reused by the print.
- **Steel bed:** fine directional grain (noise stretched horizontally) and a soft falloff toward the edges, following the sun direction.
- **Paper:** generated fibre noise and tooth, slightly irregular deckle edge, one soft contact shadow. Grain is baked into the PNG export at print resolution and omitted from SVG.
- **Plate mark:** a rounded-corner rectangle with a 1px light edge and a 2px dark edge, lit from the sun side, and paper inside it slightly smoother and darker (plate tone).
- No bloom, depth of field or vignette filter.

### Line rendering (the artwork)
- Lines are filled variable-width ribbons, not constant strokes.
- `tone = hillshade x cast shadow`. Width runs from about 1.6x the base in shadow to 0 in full light, where the line breaks into short tapered dashes before vanishing.
- Never lose the skyline: the silhouette of the furthest ridge and each major occluding edge keep a minimum width of 0.5x.
- Ink behaviour: seeded noise on width (plus or minus 12%), small pooling dots at stroke ends, 0.4px edge bleed. The same place, view and moment always give the same print.
- Flat terrain and water: the lines calm into an even, faint horizon rhythm. Water is bare paper with two or three thin lines. This must look intentional.

### Techniques (three, unmistakably different)
| Name | Look |
|---|---|
| **Engraving** (default) | Prussian ink on rag, tapered cut lines, strong plate mark |
| **Cyanotype** | Paper-white lines on uneven Prussian blue, brushed coating edges beyond the image, no plate mark |
| **Two-colour riso** | Blue carries the shadows and pink the lit slopes, multiply blend, coarse grain, 1-2 px misregistration |

Choose them from a drawer of three real swatch cards, each a live miniature of the visitor's own view.

## Layout and composition
No navbar, hero or card grid. The press bed fills the viewport and the object on it changes. Controls live on one rail and in the object's immediate margin. Text is left-aligned.

### 0. Loading
The bed and empty plate appear first, then the copper relief **rises from north to south in bands as elevation tiles arrive**, with a plain line such as "Engraving the plate: 9 of 16 tiles". No spinner.

### 1. Find a place
```
+--------------------------------------------------------------+
| Terrain Portrait                                             |
|                                                              |
|  Which ground is yours?        +--------------------------+  |
|  [ search a place or peak  ]   |  index sheet: one-ink    |  |
|                                |  hillshade map on rag,   |  |
|  Giewont                       |  with a square crop      |  |
|  Hel Peninsula                 |  frame to drag           |  |
|  Or use coordinates            +--------------------------+  |
+--------------------------------------------------------------+
```
The index sheet is a monochrome hillshade in our ink, never a default street basemap. Offer 4-5 starting places that include one flat one and one dramatic one.

### 2. Compose (the plate)
```
+--------------------------------------------------------------+
| Giewont            change place                              |
|                                                              |
|              .  .  sun arc  .  (o)  .  .                     |
|           .         [ copper relief ]           .   ( wheel )|
|                  drag to turn, scroll to zoom                |
|                                                              |
| [date] [hour]   [relief height ---o---]      [Pull the print]|
+--------------------------------------------------------------+
```
- A thin **frame on the plate** always shows exactly what will print.
- The **sun arc** is drawn over the plate as that day's real path. Drag the sun along it from dawn to dusk; shadows move live. Date and time fields stay in sync and are the accessible alternative.
- Time is **local to the place**, and the label says so ("17:40 at Giewont").
- If the sun was below the horizon: "The sun had set. Showing last light at 19:02" and offer the nearest sunrise. Do not fail or invent a moonlight mode.

### 3. The proof
```
+--------------------------------------------------------------+
|        +------------------------+                            |
|        |  plate mark            |     Technique              |
|        |  [ terrain lines ]     |     [swatch][swatch][sw.]  |
|        |                        |                            |
|        +------------------------+     Download for print     |
|   1/1       Giewont      12.06.2021   Download for plotter   |
|  coordinates, sun and relief scale    Add a second place     |
|                              (stamp)  Turn the plate again   |
+--------------------------------------------------------------+
```
- The sheet is portrait A-series (1 to 1.414) and leans 0.6 degrees until hovered. It is the largest object on screen (about 86% of viewport height).
- The title is editable by clicking the pencil line.
- Small Besley caption under the pencil line: coordinates, local date and time, sun altitude, vertical exaggeration, elevation data credit.
- PNG: A3 at 300 dpi (3508 x 4961). SVG: single line weight for pen plotters, with shadow tone made by inserting extra in-between passes.
- After the SVG download, offer **Watch the pen draw it**: a 6 s replay of the pen following the paths.

### 4. Diptych
- A second smaller plate slides onto the bed. The result is one **landscape** sheet with two plate marks side by side.
- Both share the same ground size, horizontal scale and vertical exaggeration, lit at the same moment by each place's own sun. One scale ruler (metres of height) sits between them.
- A two-position brass lever: **Same scale** / **Each its own**. Switching animates line heights over 700 ms, so the flat place visibly wakes up. The caption records which mode was printed.

## Motion
- Principle: everything has weight. Steel is slow to start and stop, paper settles, light moves continuously. Nothing bounces and nothing fades up for decoration.
- Easing: roller and wheel `cubic-bezier(0.65, 0, 0.35, 1)`; paper drop `cubic-bezier(0.2, 0.8, 0.2, 1)`; camera damping about 0.08; controls 140 ms ease-out.
- Durations: camera to framing 800 ms, roller 1600 ms, peel 1000 ms, technique change 500 ms (a brayer-like wipe across the sheet).
- Libraries: GSAP timeline for the pull (scrubbable by the wheel), R3F for the relief.
- Idle: completely calm. The plate does not auto-rotate.
- `prefers-reduced-motion`: no roller, peel, camera flight or pencil reveal. Show a 250 ms crossfade from relief to finished print. The sun slider still works.

## Micro-interactions and sound
- Cursor: grab/grabbing over plate and wheel; a pencil over the title line.
- Hovering the print: a soft light moves with the pointer across the plate mark and ink ridges, as if tilting it to the window.
- Hovering **Pull the print**: the wheel rocks by 4 degrees.
- Download: the sheet slides off the bed edge and a fresh impression remains.
- Error states, in the sheet's margin: "No elevation data here. Try a place nearer land."
- Keyboard: arrows turn and tilt the plate, +/- zoom, Enter pulls. Visible 2px `--sun` focus ring.
- Sound (Web Audio, synthesised, **muted by default**, one speaker toggle): wheel ratchet ticks tied to angle, low roller rumble, paper peel hiss, pencil scratch.

## Mobile (390 px)
- The sheet is the star: the proof fills the width with 16px margins, captions and pencil line stay legible (13px minimum on screen).
- Bed view is portrait. The roller travels **top to bottom**, driven by a horizontal knurled thumbwheel at the bottom that the thumb can scrub.
- Compose: one finger turns and tilts, pinch zooms. The sun arc sits above the plate with a 44px handle. Controls are one bottom drawer with three tabs matching the steps (place, light, print).
- Diptych: the two plates stack vertically on a portrait sheet.
- Cap device pixel ratio at 2, heightfield 160, 90 profile lines on screen. Full resolution only on export.
- Export uses the share sheet where available.

## Copy
The idea was written in Polish but no UI language was chosen. This direction assumes an **English UI** for a portfolio audience; place names keep their local spelling. Confirmed: the interface ships in English. Keep verbs consistent: "Pull the print" leads to "Print pulled".

## Cut order (first to go at the top)
1. Sound.
2. "Watch the pen draw it" replay.
3. Two-colour riso (keep Engraving and Cyanotype).
4. Ink pooling, edge bleed and pointer-following light on the print.
5. 3D sheet peel (replace with a flat lift and turn).
6. Extra shadow passes in the plotter SVG (export plain lines).
7. Diptych "Each its own" lever.
8. Whole diptych, only as a last resort.

**Never cut:** compose-in-3D with view-dependent lines, sun-driven line weight, the roller pull, plate mark with pencil title, PNG export.

The first sketch of the idea had a pen drawing the print. This direction makes the **press** the main reveal, because it connects the 3D relief to the paper in one gesture. The pen survives only as the plotter replay.

## Anti-generic checklist (project-specific)
- [ ] A screenshot of the print alone could not be mistaken for Peak Map or a Joy Division clone (tone varies with light; plate mark and pencil title are present).
- [ ] Turning the plate 90 degrees produces a visibly different portrait.
- [ ] Morning and evening at the same place produce visibly different prints.
- [ ] A flat place still looks like a deliberate composition.
- [ ] No near-black UI, cream plus terracotta, glass panels or rounded card stacks.
- [ ] Copper reads as lit metal, never as a flat orange-brown fill.
- [ ] No default map tiles, map pins or default shadcn controls (slider, date picker and tabs are restyled).
- [ ] The roller wipe is pixel-aligned: no jump between relief and print.
- [ ] No spinner; loading shows the plate being engraved.
- [ ] The pencil font appears only on the print's handwritten line.
- [ ] Exported PNG matches the on-screen proof, with fonts embedded.
- [ ] At 390px the signature moment still plays and can be scrubbed.
