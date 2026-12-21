// Works out where to stand in every room and saves it to src/data/viewpoints.json.
import { writeFileSync } from 'node:fs';
import { runnerImport } from 'vite';

const { module } = await runnerImport('./src/geometry/all-viewpoints.ts');
const { module: data } = await runnerImport('./src/data/homes.ts');
const file = new URL('../src/data/viewpoints.json', import.meta.url);
writeFileSync(file, `${JSON.stringify(module.allViewpoints(data.homes), null, 2)}\n`);
console.log('Wrote src/data/viewpoints.json');
