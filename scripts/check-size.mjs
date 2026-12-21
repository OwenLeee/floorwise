/**
 * Fails if the site grows past its budget. Sizes are what travels over the network (gzip).
 * Run `npm run build` first.
 */
import { readFileSync } from 'node:fs';
import { gzipSync } from 'node:zlib';

const KB = 1000;
/** Kilobytes. "First page" is everything needed to read and use the landing page without 3D. */
const budgets = {
  'First page': 215,
  '3D viewer, loaded after it': 175,
  'Live map, on map pages': 430,
  'Drawn map of Hong Kong': 175,
  'Drawn map of Vancouver': 110,
  'Search results page': 10,
  'Page of one home': 10,
  'Full-screen viewer': 10,
};

const manifest = JSON.parse(readFileSync('dist/.vite/manifest.json', 'utf8'));
const sizeOf = (file) => {
  const content = readFileSync(`dist/${file}`);
  // Fonts are already compressed.
  return file.endsWith('.woff2') ? content.length : gzipSync(content, { level: 9 }).length;
};

/** A module with everything it cannot start without. */
function filesOf(id, found = new Set()) {
  const chunk = manifest[id];
  if (!chunk || found.has(chunk.file)) return found;
  found.add(chunk.file);
  for (const file of [...(chunk.css ?? []), ...(chunk.assets ?? [])]) found.add(file);
  for (const next of chunk.imports ?? []) filesOf(next, found);
  return found;
}

const first = filesOf('index.html').add('index.html');
const later = (id) => [...filesOf(id)].filter((file) => !first.has(file));
/** The manifest lists both cities with the code, but a visitor loads only one. */
const drawnMap = (city) => {
  const code = later('src/map/drawn-map.ts').filter((file) => !file.endsWith('.json'));
  return [...code, ...filesOf(`src/map/drawn/${city}.json`)];
};
const groups = {
  'First page': [...first],
  '3D viewer, loaded after it': later('src/three/stage.ts'),
  'Live map, on map pages': later('src/map/live-map.ts'),
  'Drawn map of Hong Kong': drawnMap('hong-kong'),
  'Drawn map of Vancouver': drawnMap('vancouver'),
  'Search results page': later('src/pages/Results.tsx'),
  'Page of one home': later('src/pages/HomeDetail.tsx'),
  'Full-screen viewer': later('src/pages/PlanViewer.tsx'),
};

let failed = false;
for (const [name, files] of Object.entries(groups)) {
  const total = files.reduce((sum, file) => sum + sizeOf(file), 0) / KB;
  const over = total > budgets[name] || files.length === 0;
  failed ||= over;
  console.log(`${over ? 'OVER' : 'ok  '} ${name}: ${total.toFixed(1)} of ${budgets[name]} KB`);
  for (const file of files)
    console.log(`       ${(sizeOf(file) / KB).toFixed(1).padStart(6)}  ${file}`);
}
if (failed) process.exit(1);
