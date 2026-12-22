import { existsSync, readFileSync, statSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JSDOM } from 'jsdom';
import { describe, expect, test } from 'vitest';

const WEB = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => readFileSync(join(WEB, file), 'utf8');
const NAME = 'Moon Insight 153';
const LIVE = 'https://alejandrodevas.github.io/Moon_Insight_153/';
const PAGES = ['index.html', 'inicio/index.html', 'public/juego/index.html'];
const head = (file) => new JSDOM(read(file)).window.document;

describe('one name', () => {
  test('every page says Moon Insight 153, in that order', () => {
    for (const file of [...PAGES, 'inicio/start.js']) expect(read(file), file).not.toMatch(/insight moon/i);
    expect(head('index.html').title).toBe(NAME);
    expect(head('inicio/index.html').title).toContain(NAME);
    expect(head('inicio/index.html').querySelector('#intro h1').textContent).toBe(NAME);
  });
});

describe('one set of typefaces', () => {
  test('the start screen uses the typefaces of the app, served from the site', () => {
    expect(read('inicio/start.js')).toMatch(/import '@fontsource\/barlow\/latin-400\.css'/);
    expect(read('inicio/start.js')).toMatch(/import '@fontsource\/barlow-condensed\/latin-600\.css'/);
    expect(read('inicio/start.js')).toMatch(/import '@fontsource\/ibm-plex-mono\/latin-500\.css'/);
    const css = read('inicio/index.html');
    expect(css).toMatch(/font-family:Barlow/);
    expect(css).not.toMatch(/font(?:-family)?:[^;}]*?(?<!,)\b(?:ui-monospace|system-ui)/);
  });

  test('so does the game', () => {
    const game = read('public/juego/index.html') + read('public/juego/fonts.css');
    expect(game).not.toMatch(/Fredoka|JetBrains/);
    expect(read('public/juego/fonts.css')).toMatch(/'Barlow'[\s\S]*'IBM Plex Mono'/);
  });
});

describe('icon and share preview', () => {
  const asset = (file, url) => {
    if (url.startsWith(LIVE)) return join(WEB, 'public', url.slice(LIVE.length));
    return url.startsWith('/') ? join(WEB, 'public', url) : join(WEB, dirname(file), url);
  };

  test.each(PAGES)('%s has an icon for the tab and one for the home screen', (file) => {
    const document = head(file);
    for (const rel of ['icon', 'apple-touch-icon']) {
      const link = document.querySelector(`link[rel="${rel}"]`);
      expect(link, rel).not.toBeNull();
      expect(existsSync(asset(file, link.getAttribute('href'))), link.getAttribute('href')).toBe(true);
    }
  });

  test.each(PAGES)('%s says what it is when its link is shared', (file) => {
    const document = head(file);
    const og = (name) => document.querySelector(`meta[property="og:${name}"]`)?.content;
    expect(document.querySelector('meta[name="description"]').content.length).toBeGreaterThan(40);
    expect(og('title')).toBeTruthy();
    expect(og('description').length).toBeGreaterThan(40);
    expect(og('site_name')).toBe(NAME);
    expect(og('url').startsWith(LIVE)).toBe(true);
    expect(document.querySelector('meta[name="twitter:card"]').content).toBe('summary_large_image');
    // the apps that show the preview need a full address
    expect(og('image').startsWith(LIVE)).toBe(true);
    const image = asset(file, og('image'));
    const bytes = readFileSync(image);
    // a JPEG of 1200 x 630, light enough for every messaging app (WhatsApp skips the heavy ones)
    const frame = [0xc0, 0xc2].map((marker) => bytes.indexOf(Buffer.from([0xff, marker, 0x00, 0x11]))).find((at) => at > 0);
    expect([bytes.readUInt16BE(frame + 7), bytes.readUInt16BE(frame + 5)]).toEqual([1200, 630]);
    expect(statSync(image).size).toBeLessThan(300_000);
  });
});
