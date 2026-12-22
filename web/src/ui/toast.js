const TOAST_MS = 2200;

/** A short message that fades by itself (a polite status for screen readers too). */
export function showToast(text, ms = TOAST_MS) {
  document.querySelector('.toast')?.remove();
  const toast = document.createElement('div');
  toast.className = 'toast';
  toast.textContent = text;
  toast.setAttribute('role', 'status');
  document.body.append(toast);
  setTimeout(() => toast.remove(), ms);
}
