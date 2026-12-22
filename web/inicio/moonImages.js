/**
 * The images of the Moon and their format: the whole globe, the cap from 45° S and the relief around the pole, each with
 * its normal map. They are made by scripts/build-moon-images.sh, which explains why two of them are not WebP.
 */
export const MOON_IMAGES = { moon: 'webp', moon_normal: 'jpg', capa_color: 'webp', capa_normal: 'jpg', polo_sur_color: 'webp', polo_sur_normal: 'webp' };

const LARGE_SIDE = 4096; // the longest side, in pixels, of the large set

/**
 * Whether to use the half-size set: on a phone or tablet (its screen shows no more detail, and it may be paying for the
 * data), when the visitor asked the browser to save data, or when the graphics chip cannot hold the large images.
 * @param {Window} env
 * @param {number} [maxTextureSize] the largest texture the graphics chip takes
 */
export function wantsSmallImages(env, maxTextureSize = LARGE_SIDE) {
  const touch = env.matchMedia?.('(hover: none) and (pointer: coarse), (max-width: 720px), (max-height: 520px)').matches ?? false;
  return touch || Boolean(env.navigator?.connection?.saveData) || maxTextureSize < LARGE_SIDE;
}

/** The relief of the globe is a single file: at half the size a phone shows it blurred beside the cap. */
const ONE_SIZE = 'moon_normal';

/** The file of each image, by name. */
export function moonImages(small) {
  return Object.fromEntries(Object.entries(MOON_IMAGES).map(([name, format]) => [name, `${name}${small && name !== ONE_SIZE ? '-small' : ''}.${format}`]));
}
