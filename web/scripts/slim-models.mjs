// Takes out of the 3D models (public/models/*.glb) the JPEG and PNG copies of textures that also come as WebP. Every
// browser that can run the page reads WebP, so the copies are only downloaded, never drawn; nothing else changes.
// Run it with `npm run slim-models` after adding or replacing a model; the output is committed.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const MODELS = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'models');
const WEBP = 'EXT_texture_webp';
const pad4 = (n) => (n + 3) & ~3;

function readGlb(bytes) {
  const jsonLength = bytes.readUInt32LE(12);
  const json = JSON.parse(bytes.subarray(20, 20 + jsonLength).toString('utf8'));
  const start = 20 + jsonLength + 8;
  return { json, bin: bytes.subarray(start, start + bytes.readUInt32LE(20 + jsonLength)) };
}

function writeGlb(json, bin) {
  const text = Buffer.from(JSON.stringify(json), 'utf8');
  const jsonChunk = Buffer.alloc(pad4(text.length), 0x20);
  text.copy(jsonChunk);
  const header = Buffer.alloc(20);
  header.write('glTF', 0);
  header.writeUInt32LE(2, 4);
  header.writeUInt32LE(20 + jsonChunk.length + 8 + bin.length, 8);
  header.writeUInt32LE(jsonChunk.length, 12);
  header.write('JSON', 16);
  const binHeader = Buffer.alloc(8);
  binHeader.writeUInt32LE(bin.length, 0);
  binHeader.write('BIN\0', 4);
  return Buffer.concat([header, jsonChunk, binHeader, bin]);
}

/** Every object of the file that points at a buffer view, wherever it is (accessors, images, Draco extensions...). */
function viewUsers(node, found = []) {
  if (Array.isArray(node)) node.forEach((item) => viewUsers(item, found));
  else if (node && typeof node === 'object') {
    if (Number.isInteger(node.bufferView)) found.push(node);
    Object.values(node).forEach((value) => viewUsers(value, found));
  }
  return found;
}

function slim({ json, bin }) {
  const doubled = (json.textures ?? []).filter((x) => x.extensions?.[WEBP] && x.source !== undefined);
  if (!doubled.length) return null;
  for (const texture of doubled) delete texture.source;
  json.extensionsRequired = [...new Set([...(json.extensionsRequired ?? []), WEBP])];

  // keep the images a texture still uses, and number them again
  const sourceOf = (x) => x.extensions?.[WEBP]?.source ?? x.source;
  const keptImages = [...new Set(json.textures.map(sourceOf))].sort((a, b) => a - b);
  for (const texture of json.textures) {
    const next = keptImages.indexOf(sourceOf(texture));
    if (texture.extensions?.[WEBP]) texture.extensions[WEBP].source = next;
    else texture.source = next;
  }
  json.images = keptImages.map((i) => json.images[i]);

  // and the same for the pieces of the binary part
  const users = viewUsers(json);
  const keptViews = [...new Set(users.map((u) => u.bufferView))].sort((a, b) => a - b);
  for (const user of users) user.bufferView = keptViews.indexOf(user.bufferView);
  const parts = [];
  let offset = 0;
  json.bufferViews = keptViews.map((i) => {
    const view = json.bufferViews[i];
    const from = view.byteOffset ?? 0;
    const part = Buffer.alloc(pad4(view.byteLength));
    bin.copy(part, 0, from, from + view.byteLength);
    parts.push(part);
    const moved = { ...view, byteOffset: offset };
    offset += part.length;
    return moved;
  });
  json.buffers = [{ byteLength: offset }];
  return writeGlb(json, Buffer.concat(parts));
}

for (const name of readdirSync(MODELS).filter((f) => f.endsWith('.glb'))) {
  const path = join(MODELS, name);
  const before = readFileSync(path);
  const after = slim(readGlb(before));
  if (!after) continue;
  writeFileSync(path, after);
  console.log(`${name}: ${Math.round(before.length / 1024)} -> ${Math.round(after.length / 1024)} KB`);
}
