import { readdirSync, readFileSync } from 'node:fs';

interface LockedPackage {
  version: string;
  license?: string;
  dev?: boolean;
}

const root = new URL('../', import.meta.url);
const read = (path: string) => readFileSync(new URL(path, root), 'utf8');

/** Part of every page, though npm lists it as a development package. */
const SHIPPED_TOO = new Set(['node_modules/tailwindcss']);

const MAP_DATA = `Map data
OpenStreetMap contributors, https://www.openstreetmap.org/copyright

The drawn maps of Hong Kong and Vancouver on this site are simplified from OpenStreetMap. That data
is made available under the Open Database License 1.0, https://opendatacommons.org/licenses/odbl/1-0/
Any rights in individual contents of the database are licensed under the Database Contents License
1.0, https://opendatacommons.org/licenses/dbcl/1-0/
The rights that Floorwise reserves in its own work do not cover this data or the drawn maps.

The live map uses tiles from OpenFreeMap, https://openfreemap.org, in the OpenMapTiles schema,
https://www.openmaptiles.org/, which is under CC BY 4.0,
https://creativecommons.org/licenses/by/4.0/`;

/** The licence text that came with a package. Some keep it at the end of their README. */
function licenceText(path: string): string {
  const files = readdirSync(new URL(`${path}/`, root));
  const texts = files
    .filter((file) => /^(licen[cs]e|copying|notice)/i.test(file))
    .map((file) => read(`${path}/${file}`).trim());
  if (texts.length > 0) return texts.join('\n\n');
  const readme = files.find((file) => /^readme/i.test(file));
  const [, section] = readme ? read(`${path}/${readme}`).split(/^#+ *licen[cs]e.*$/im) : [];
  if (section && /copyright/i.test(section)) return section.trim();
  throw new Error(`${path} has no licence text, so its notice cannot be made`);
}

/** Packages whose code can reach a visitor. Type definitions never do. */
export function shippedPackages(): [path: string, locked: LockedPackage][] {
  const { packages } = JSON.parse(read('package-lock.json')) as {
    packages: Record<string, LockedPackage>;
  };
  return Object.entries(packages).filter(
    ([path, { dev }]) =>
      path !== '' && (!dev || SHIPPED_TOO.has(path)) && !path.includes('node_modules/@types/'),
  );
}

export function thirdPartyNotices(): string {
  const parts = shippedPackages().map(([path, { version, license }]) => {
    const name = path.slice(path.lastIndexOf('node_modules/') + 'node_modules/'.length);
    return `${name} ${version}${license ? ` (${license})` : ''}\n\n${licenceText(path)}`;
  });
  const heading = `Floorwise is made with the work below. Each part belongs to its authors and keeps its own licence.`;
  return `${[heading, MAP_DATA, ...parts].join(`\n\n${'-'.repeat(80)}\n\n`)}\n`;
}
