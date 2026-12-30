# Nowhere

A world map for wandering. Pick a place, fly there, and in some countries the anthem swells as you land.

**[nowhere.ahmedelgaml.com](https://nowhere.ahmedelgaml.com)**

![Nowhere: a dark world map with Egypt glowing orange](frontend/public/preview.png)

## What you can do

- **Start from home.** Choose your country once and every visit begins there. The choice stays in your browser.
- **Fly anywhere.** Click a country, or press `/` to search. Long trips pull back to show the distance, then come down.
- **Listen.** Twelve anthems so far, each cut to its most memorable part and timed to the landing.
- **Notice the colours.** Countries that share a shade share a clock.
- **Drag forever.** The world wraps around, with mouse, touch, trackpad or keyboard. Every trip round has its own light: cross the line in the Pacific where the map starts again, and it spreads from there, the way you're going.

## How it's made

React, TypeScript and Vite. The map is plain SVG with no mapping library, and there is no backend yet because nothing needs one.

A few parts that were interesting to solve:

- **The camera lives outside React.** It changes on every frame, so it writes one `transform` straight to the page and React only re-renders when something you can read changes. The maths is pure functions in [`lib/camera.ts`](frontend/src/lib/camera.ts), which makes it easy to test.
- **Flights follow a curve.** Zooming and panning at fixed speeds feels wrong over long distances, so flights use van Wijk and Nuij's [smooth zooming and panning](https://doi.org/10.1109/INFVIS.2003.1249004).
- **Two levels of detail.** The full borders are over 200,000 points, too heavy to redraw while dragging. [`build-map.mjs`](frontend/scripts/build-map.mjs) makes a light version for seeing the world and a detailed one for close up. Neighbours share each border line, so simplifying never opens a gap between them.
- **Music that lands on time.** A flight knows its length at take-off, so the anthem can reach full volume as the camera stops. The fade follows how loud sound feels, not the raw volume number.
- **A new light on every trip.** Three copies of the map sit side by side, each with its own colours. Every country knows its place on the map, and one number says how far the light has spread, so more than 200 places change in order without 200 timers.
- **Small things.** Reduced motion is respected, everything works from the keyboard, and nothing about you leaves your browser.

## Run it

You need Node 20.19 or newer.

```bash
cd frontend
npm install
npm run dev
```

| Command | What it does |
|---|---|
| `npm test` | Runs the tests |
| `npm run build` | Checks the types and builds the site |
| `npm run build:map` | Rebuilds the map files after a change to `scripts/map-source.json` |

## Credits

- **Anthems:** recordings by the United States Navy Band, in the public domain, from [Wikimedia Commons](https://commons.wikimedia.org/wiki/Category:Audio_files_of_national_anthems_performed_by_the_United_States_Navy_Band).
- **Fonts:** [Fraunces](frontend/public/fonts/fraunces-OFL.txt) and [Inter](frontend/public/fonts/inter-OFL.txt), both under the SIL Open Font License.

Map shapes are simplified for drawing and are not a reference for borders.

Made by [Ahmed Elgaml](https://ahmedelgaml.com).
