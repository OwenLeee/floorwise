<img src="brand/lockup.svg" alt="Floorwise" width="320" />

**Walk through the floor plan before you visit.**

Floorwise is a portfolio demo about reading floor plans. It has twelve rental homes, six in Hong Kong and six in Vancouver. Each one is a measured drawing that rises into a 3D model. You can stand in any room, look out of the window, and switch from day to evening.

![A white model of a two-bedroom flat on an orange ground, with the headline "Twelve homes you can stand inside"](public/share.png)

> **Every home is fictional.** The names, rents, floors and exact places are invented. What you see from the windows is a drawn impression of each district, not the real view. Nothing here can be rented.

## Run it

You need Node 22.22 or newer.

```sh
npm ci --ignore-scripts
npm run dev
```

There are no keys, accounts or environment variables to set up.

| Command                                         | What it does                                                                                                                                                                                  |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `npm run build`, then `npm run preview`         | Builds the site and serves it with the same security headers as the real host                                                                                                                 |
| `npm run lint`, `npm run typecheck`, `npm test` | Biome, TypeScript, and unit tests for the data and geometry                                                                                                                                   |
| `npm run test:browser`                          | Playwright tests in Chromium, Firefox and WebKit, at desktop and phone size. Build first. The first time, run `npx playwright install`. On Linux without a screen, put `xvfb-run -a` in front |
| `npm run pictures`                              | Saves pictures of the main screens in `pictures/`. Build first                                                                                                                                |
| `npm run size`                                  | Checks the size budget. Build first                                                                                                                                                           |
| `npm run frames`                                | Measures frame rates on your own graphics card. Build first                                                                                                                                   |
| `npm run viewpoints`                            | Works out the best place to stand in each room. Run it after you change a plan                                                                                                                |
| `npm run brand`                                 | Makes the icons and the share picture from `brand/`. Build first                                                                                                                              |

## How it works

It is a static site: Vite, React, Tailwind CSS and TypeScript, with three.js for the models and MapLibre for the maps. There is no server.

```
src/
  data/         homes, floor plans and surroundings, as plain typed data
  geometry/     walls, areas, windows and viewpoints: no React, no 3D, all unit tested
  three/        the model, the camera, and the scenery outside the windows
  map/          the live map, and the drawn map that replaces it when tiles fail
  components/   the plan drawing, the 3D stage, the lever, the header and so on
  pages/        one file for each kind of page
```

- **One list, drawn twice.** `components/PlanDrawing.tsx` and `three/storey-model.ts` read the same walls and furniture, so the drawing and the model cannot disagree.
- **The page comes first, 3D after.** The drawing is on the page at once. The 3D code loads after that, takes the drawing's place and raises the walls. If a browser has no WebGL, the drawing stays.
- **Pictures are made in your browser.** The pictures of rooms are drawn from the models when you scroll near them. There are no photographs.
- **Two maps.** The live map uses OpenFreeMap tiles. If they fail, or are not ready in four seconds, a drawn map from this site takes over with the same pins.
- **Keyboard and screen readers.** Everything works from the keyboard except moving the map. Its zoom buttons and pins do, and the list beside it has the same homes in words. In a model, the arrow keys turn it or turn your head, and plus and minus zoom.
- **Strict headers.** `vercel.json` holds the content security policy. The only outside address it allows is the map tile server. The browser tests run under the same policy and fail if a page breaks it.

## How a home is described

A plan is a list of measurements in metres. `x` runs right and `y` runs down the page.

```ts
walls: [
  outside([0, 0], [5.6, 0], sliding(0.5, 2), casement(3, 2.2)),
  inside([3.5, 4.9], [3.5, 8.2], door(1.05, 0.75)),
],
rooms: [room('Bathroom', 'bathroom', 3.5, 5.75, 2.1, 2.45)],
furniture: [item('sofa', 0.15, 2.3, 0.92, 1.9, 'west')],
```

An opening gives its distance along the wall, then its width. Furniture gives its rectangle and the side its back is on. Areas, labels, window directions and the pictures all come from this list.

`data/homes.ts` gives each plan a name, a rent, a paint colour, a storey and `topFaces`, the compass bearing that the top of the plan faces.

### How the scenery is described

`data/surroundings.ts` says what stands around each home, in compass bearings and metres:

```ts
{ kind: 'water', sector: [140, 250], distance: [30, 420] },
{ kind: 'street', bearing: 215, distance: 9, width: 11, cars: true },
```

A home on the 17th floor that faces south sees whatever is listed to the south, from that height. `scenerySeed` places the buildings and boats, so a view is the same on every visit.

### Add a home

1. Write a plan in `src/data/plans/`, and add the home to `src/data/homes.ts` with a paint of its own.
2. Run `npm run viewpoints`.
3. Run `npm test`. The tests check that you can walk from the front door to every room, that every bit of floor is in one room, that furniture stands in the right rooms and clear of each door's swing, and that the main window looks towards what the page says it does. They also want the way the home faces, in `tests/unit/homes.test.ts`.

## After the first deploy

Two things that no test here covers:

- Ask for a file that does not exist: `curl -I https://<site>/assets/nothing.js`. The answer must not carry the one-year `Cache-Control` that `vercel.json` gives to `/assets/`, or a visitor could keep the missing file after a rollback.
- Open the site on a real phone. Drag the lever, scroll past a map with one finger, stand in a room, and come back to the tab after using another app.

## Licence

The code is public to read, not to reuse. All rights are reserved.

## Credits

The parts below belong to others and keep their own licences. The footer links to the full notices, `third-party-notices.txt`, which the build and the dev server make from the installed packages.

- Map data © [OpenStreetMap](https://www.openstreetmap.org/copyright) contributors, under the [Open Database License](https://opendatacommons.org/licenses/odbl/). This includes the drawn maps in `src/map/drawn/`, which are simplified from it.
- Map tiles by [OpenFreeMap](https://openfreemap.org), with the [OpenMapTiles](https://www.openmaptiles.org/) schema (CC BY 4.0).
- [Archivo](https://github.com/Omnibus-Type/Archivo) by Omnibus-Type, under the SIL Open Font License 1.1. The letters in the logo are outlines of it.
- [React](https://react.dev), [React Router](https://reactrouter.com), [three.js](https://threejs.org), [Tailwind CSS](https://tailwindcss.com) and [Vite](https://vite.dev), under the MIT License. [MapLibre GL JS](https://maplibre.org), under the BSD 3-Clause License.
- The homes, floor plans, scenery and logo were made for this project.
