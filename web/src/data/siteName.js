import { getLocale } from '../i18n.js';

/**
 * The name of a site for people: the title of its sign in the active language ("Borde de Shackleton (Sitio 04)"),
 * the same one the start screen shows. Without a sign, the name of the catalogue, which is in English.
 * @param {{id: string, name: string}} entry of the catalogue (sites/index.json)
 * @param {Map<string, {info?: object}>} sites
 */
export function siteName(entry, sites) {
  return sites.get(entry.id)?.info?.sign?.[getLocale()]?.title ?? entry.name;
}
