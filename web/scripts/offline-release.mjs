/**
 * Writes `sw.js`, the service worker that keeps the page for offline use (src/offline/worker.js), once the rest of the
 * site is built: it needs the list of files of the release and the print of each one.
 */
import { createHash } from 'node:crypto';
import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';

// nothing the page itself asks for: older font files, the copy of the Draco decoder that three.js brings (the page uses
// draco/), notes, and the picture shown by messaging apps
const UNUSED = [/\.woff$/, /^assets\/draco_/, /\.md$/, /^share\.jpg$/, /^sw\.js$/];
// what every visitor keeps; the rest is kept by whoever opens it
const CORE = [/^(inicio\/)?index\.html$/, /^assets\//, /^juego\//, /^sites\/index\.json$/, /^sites\/[^/]+\/info\.json$/, /^manifest\.webmanifest$/, /^icon\.svg$/];

/** The files of a built site with the print of their contents, and which ones every visitor keeps. */
export function releaseFiles(dir) {
  const paths = readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile())
    .map((entry) => join(entry.parentPath, entry.name).slice(dir.length + 1).split(sep).join('/'))
    .filter((path) => !UNUSED.some((pattern) => pattern.test(path)))
    .sort();
  const print = (path) => createHash('sha256').update(readFileSync(join(dir, path))).digest('hex').slice(0, 16);
  return {
    files: Object.fromEntries(paths.map((path) => [path, print(path)])),
    core: paths.filter((path) => CORE.some((pattern) => pattern.test(path))),
  };
}

/** The Vite plugin. */
export function offlineRelease() {
  let dir;
  return {
    name: 'offline-release',
    apply: 'build',
    configResolved(config) {
      dir = resolve(config.root, config.build.outDir);
    },
    closeBundle() {
      const worker = readFileSync(fileURLToPath(new URL('../src/offline/worker.js', import.meta.url)), 'utf8');
      writeFileSync(join(dir, 'sw.js'), `const RELEASE = ${JSON.stringify(releaseFiles(dir))};\n${worker}`);
    },
  };
}
