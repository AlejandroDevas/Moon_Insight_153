/**
 * Small line icons (24 x 24, drawn with the current text colour) for the top bar and the player.
 * They are static strings written here, never built from user data.
 */
const PATHS = {
  menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
  chevron: '<path d="m6 9 6 6 6-6"/>',
  check: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  close: '<path d="M6 6l12 12M18 6 6 18"/>',
  play: '<path class="fill" d="M8 5.5v13l11-6.5z"/>',
  pause: '<path class="fill" d="M7 5h3.5v14H7zM13.5 5H17v14h-3.5z"/>',
  back: '<path d="m12 7-5 5 5 5M18 7l-5 5 5 5"/>',
  forward: '<path d="m12 7 5 5-5 5M6 7l5 5-5 5"/>',
  sound: '<path d="M4 10v4h3.5L12 18V6L7.5 10z"/><path d="M15.5 9a4 4 0 0 1 0 6M18 6.5a7.5 7.5 0 0 1 0 11"/>',
  shadow: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2.5M12 18.5V21M3 12h2.5M18.5 12H21M5.6 5.6l1.8 1.8M16.6 16.6l1.8 1.8M5.6 18.4l1.8-1.8M16.6 7.4l1.8-1.8"/>',
  image: '<rect x="4" y="5" width="16" height="14" rx="1.5"/><path d="m4 16 4.5-4.5 3.5 3.5 3-3 5 5"/><circle cx="9" cy="9.5" r="1.2"/>',
  orbit: '<circle cx="12" cy="12" r="2.5"/><path d="M4 12a8 4 0 1 0 16 0 8 4 0 1 0-16 0" transform="rotate(-25 12 12)"/>',
  home: '<path d="m4 11.5 8-7 8 7"/><path d="M6.5 10v9.5h4v-5h3v5h4V10"/>',
  gamepad: '<path d="M7.5 8h9a4.5 4.5 0 0 1 4.4 5.4l-.7 3.2a2 2 0 0 1-3.4 1l-1.9-2.1h-4.6l-1.9 2.1a2 2 0 0 1-3.4-1l-.7-3.2A4.5 4.5 0 0 1 7.5 8z"/><path d="M8 10.5v3M6.5 12h3"/><circle cx="15.5" cy="11.2" r=".6"/><circle cx="17.5" cy="13" r=".6"/>',
  speed: '<path d="M4.5 16a8 8 0 1 1 15 0"/><path d="m12 13 4-4"/>',
  event: '<rect x="4" y="5.5" width="16" height="14" rx="2"/><path d="M4 10h16M8.5 3.5v4M15.5 3.5v4"/><path d="m10.5 14.5 1.5 1.5 2.5-3"/>',
  eyeBubble: '<path d="M5 4.5h14a2 2 0 0 1 2 2v8.5a2 2 0 0 1-2 2h-6.5L8.5 20.5V17H5a2 2 0 0 1-2-2V6.5a2 2 0 0 1 2-2z"/><path d="M7.5 10.7s1.8-3 4.5-3 4.5 3 4.5 3-1.8 3-4.5 3-4.5-3-4.5-3z"/><circle cx="12" cy="10.7" r="1.2"/>',
  speaker: '<path d="M5 10v4h3.5L13 18V6L8.5 10z"/><path d="M16.5 9.5a3.5 3.5 0 0 1 0 5"/>',
  fullscreen: '<path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5"/>',
  fullscreenExit: '<path d="M9 4v5H4M15 4v5h5M9 20v-5H4M15 20v-5h5"/>',
  sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
  layers: '<path d="m12 4 8.5 4.5L12 13 3.5 8.5z"/><path d="m3.5 12.5 8.5 4.5 8.5-4.5"/><path d="m3.5 16.2 8.5 4.5 8.5-4.5"/>',
  zoom: '<circle cx="10.5" cy="10.5" r="5.5"/><path d="m15 15 5 5M8 10.5h5"/>',
  meteor: '<path d="M3.5 3.5 10 10"/><circle cx="16.5" cy="16.5" r="3.5"/>',
  quake: '<path d="M2.5 12H6l2-4.5 3 9 2.5-6.5 2 2h6"/>',
  slope: '<path d="M3 19 9.5 8l4.5 7 2.5-3.5 4.5 7.5z"/>',
  radiation: '<circle cx="12" cy="12" r="2"/><path d="M12 4v3M12 17v3M4 12h3M17 12h3M6.3 6.3l2 2M15.7 15.7l2 2M6.3 17.7l2-2M15.7 8.3l2-2"/>',
};

/**
 * @param {keyof typeof PATHS} name
 * @returns {SVGSVGElement}
 */
export function icon(name) {
  const template = document.createElement('template');
  template.innerHTML = `<svg class="icon icon-${name}" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${PATHS[name]}</svg>`;
  return template.content.firstElementChild;
}

export const ICON_NAMES = Object.keys(PATHS);
