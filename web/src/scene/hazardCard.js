/**
 * The hazard card: a folding panel in the 3D view that says what the probabilities are, what is coming in the
 * next 12 months, and whether a solar storm is on right now. Nothing here moves the timeline by itself: the
 * visitor chooses a date from the list.
 */
import { formatDate, getLocale, t } from '../i18n.js';
import { icon } from '../ui/icons.js';

const DAY_MS = 86_400_000;
const UPCOMING_MS = 365 * DAY_MS;
const MAX_UPCOMING = 6;
// The examples show what an event looks like in 3D; storms have no 3D effect, so they have no example.
const EXAMPLES = ['meteor', 'quake', 'landslide'];
const ICON = { meteor: 'meteor', quake: 'quake', landslide: 'slope', radiation: 'radiation' };

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

/** A percentage in the active language. Very small chances are shown as a bound, not as 0. */
function percent(p) {
  const format = new Intl.NumberFormat(getLocale(), { style: 'percent', maximumFractionDigits: 1 });
  return p < 0.001 ? `< ${format.format(0.001)}` : format.format(p);
}

function number(value) {
  return new Intl.NumberFormat(getLocale(), { maximumSignificantDigits: 2 }).format(value);
}

/** One line for an upcoming event: its kind and what is known about it. */
function detailOf(event) {
  if (event.type === 'meteor') return t('hazard.meteorDetail', { m: Math.round(event.diameterM) });
  if (event.type === 'quake') {
    return t('hazard.quakeDetail', { m: event.magnitude.toFixed(1), km: Math.round(event.distanceKm) });
  }
  if (event.type === 'landslide') {
    return t('hazard.quakeDetail', { m: event.magnitude.toFixed(1), km: Math.round(event.distanceKm) });
  }
  return event.level;
}

/** Events that a visitor should see in the list: all impacts and storms, and the quakes that are close or strong. */
function listed(event) {
  if (event.type !== 'quake') return true;
  return event.distanceKm <= 1000 || event.magnitude >= 4;
}

/**
 * @param {HTMLElement} parent the scene HUD
 * @param {{
 *   onJump: (timeMs: number) => void,
 *   onExample: (type: string) => void,
 *   onDemo: (on: boolean) => void,
 *   getHazards: (demo: boolean) => ({events: object[], summary: object[]} | null),
 *   getTime: () => number,
 * }} handlers
 */
export function createHazardCard(parent, { onJump, onExample, onDemo, getHazards, getTime }) {
  const card = el('details', 'hazard-card');
  card.hidden = true;
  const title = el('summary', 'hazard-title');
  const note = el('p', 'hazard-note');
  const demoLabel = el('label', 'hazard-demo');
  const demoInput = document.createElement('input');
  demoInput.type = 'checkbox';
  demoInput.addEventListener('change', () => onDemo(demoInput.checked));
  const demoText = el('span');
  demoLabel.append(demoInput, demoText);
  const demoNote = el('p', 'hazard-banner');
  demoNote.hidden = true;
  const banner = el('p', 'hazard-banner');
  banner.hidden = true;
  banner.setAttribute('role', 'status');
  const upcomingTitle = el('h3', 'hazard-heading');
  const upcoming = el('ul', 'hazard-list');
  const tableTitle = el('h3', 'hazard-heading');
  const table = el('table', 'hazard-table');
  const examples = el('div', 'hazard-examples');
  const exampleButtons = EXAMPLES.map((type) => {
    const button = el('button', 'hazard-example');
    button.type = 'button';
    button.append(icon(ICON[type]));
    button.addEventListener('click', () => onExample(type));
    examples.append(button);
    return { type, button };
  });
  card.append(title, note, demoLabel, demoNote, banner, upcomingTitle, upcoming, tableTitle, table, examples);
  parent.append(card);

  let renderedKey = null;
  let renderedSite = null;
  let renderedLocale = null;

  /** The fixed words of the card, in the active language. */
  function applyTexts() {
    title.textContent = t('hazard.title');
    note.textContent = t('hazard.note');
    upcomingTitle.textContent = t('hazard.next');
    tableTitle.textContent = t('hazard.table.caption');
    demoText.textContent = t('hazard.demo');
    demoNote.textContent = t('hazard.demoNote');
    for (const { type, button } of exampleButtons) {
      const label = `${t('hazard.example')}: ${t(`hazard.row.${type}`)}`;
      button.title = label;
      button.setAttribute('aria-label', label);
    }
    renderedLocale = getLocale();
  }
  applyTexts();

  function renderTable(summary) {
    const head = el('tr');
    for (const key of ['hazard.col.hazard', 'hazard.col.probability', 'hazard.col.rate']) {
      head.append(el('th', null, t(key)));
    }
    const body = summary.map((row) => {
      const label = t(`hazard.row.${row.type === 'radiation' ? row.level : row.type}`);
      const tr = el('tr');
      tr.append(el('th', null, label), el('td', null, percent(row.probability)), el('td', null, number(row.ratePerYear)));
      return tr;
    });
    table.replaceChildren(el('thead'), el('tbody'));
    table.querySelector('thead').append(head);
    table.querySelector('tbody').append(...body);
  }

  function renderUpcoming(events, now) {
    const soon = events.filter((e) => e.atMs > now && e.atMs <= now + UPCOMING_MS && listed(e));
    const items = soon.slice(0, MAX_UPCOMING).map((event) => {
      const li = el('li');
      const button = el('button', 'hazard-jump');
      button.type = 'button';
      button.append(icon(ICON[event.type]), el('span', null, `${formatDate(event.atMs)} · ${t(`hazard.row.${event.type === 'radiation' ? event.level : event.type}`)}`));
      button.append(el('span', 'hazard-detail', detailOf(event)));
      button.addEventListener('click', () => onJump(event.atMs));
      li.append(button);
      return li;
    });
    upcoming.replaceChildren(...(items.length ? items : [el('li', 'hazard-empty', t('hazard.none'))]));
  }

  /** Redraw what has changed. Cheap to call on every frame: the card is only rebuilt when the day or site changes. */
  function update(siteId, demo = false) {
    const hazards = getHazards(demo);
    if (!hazards) {
      card.hidden = true;
      return;
    }
    card.hidden = false;
    const now = getTime();
    if (getLocale() !== renderedLocale) applyTexts();
    demoInput.checked = demo;
    demoNote.hidden = !demo;
    const siteKey = `${siteId}|${demo}|${getLocale()}`;
    const key = `${siteKey}|${Math.floor(now / DAY_MS)}`;
    if (key === renderedKey) return;
    if (siteKey !== renderedSite) renderTable(hazards.summary);
    const storm = hazards.events.find((e) => e.type === 'radiation' && e.atMs <= now && now < e.endMs);
    banner.hidden = !storm;
    if (storm) banner.textContent = t('hazard.storm', { level: storm.level, until: formatDate(storm.endMs) });
    renderUpcoming(hazards.events, now);
    renderedKey = key;
    renderedSite = siteKey;
  }

  return { el: card, update };
}
