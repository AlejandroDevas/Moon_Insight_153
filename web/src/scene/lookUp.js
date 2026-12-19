/**
 * Metres to raise a free-orbit camera, together with the point it orbits, so that it stays `clearanceM`
 * above the ground. Dragging the orbit below the horizon would put the camera underground; raising
 * the orbit's centre instead keeps the camera on the surface and tilts the view up towards the sky,
 * all the way to straight up.
 * @param {number} cameraY camera height before the lift (m)
 * @param {number} groundY terrain height under the camera (m)
 * @param {number} clearanceM
 */
export function lookUpLift(cameraY, groundY, clearanceM) {
  return Math.max(0, groundY + clearanceM - cameraY);
}
