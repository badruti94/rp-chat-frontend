const EVENT_NAME = 'rp:toast';

export function sendToast(message, kind = 'info', duration = 4000) {
  if (!message) return;
  window.dispatchEvent(
    new CustomEvent(EVENT_NAME, { detail: { message: String(message), kind, duration } }),
  );
}

export const toast = {
  info: (message, duration) => sendToast(message, 'info', duration),
  success: (message, duration) => sendToast(message, 'success', duration),
  error: (message, duration) => sendToast(message, 'error', duration ?? 6000),
};

export const TOAST_EVENT_NAME = EVENT_NAME;
