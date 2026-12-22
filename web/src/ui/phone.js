/** The screens that get the phone layout: narrow ones, and phones held sideways. The same condition as in ui.css. */
export const PHONE_QUERY = '(max-width: 720px), (max-height: 520px)';

/** Whether the screen is a phone's right now. */
export const isPhone = () => Boolean(window.matchMedia?.(PHONE_QUERY)?.matches);

/**
 * Calls `apply` with whether the screen is a phone's: once now, and again each time that changes
 * (the visitor turns the phone or resizes the window).
 * @param {(phone: boolean) => void} apply
 * @returns {() => void} stops listening
 */
export function watchPhone(apply) {
  const query = window.matchMedia?.(PHONE_QUERY);
  apply(Boolean(query?.matches));
  if (!query?.addEventListener) return () => {};
  const onChange = (event) => apply(event.matches);
  query.addEventListener('change', onChange);
  return () => query.removeEventListener('change', onChange);
}
