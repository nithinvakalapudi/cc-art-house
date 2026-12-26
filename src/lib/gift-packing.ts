export const GIFT_PACKING_FEE = 50;
const storageKey = 'cc-art-gift-packing';

export function readGiftPacking(): { enabled: boolean; message: string } {
  try {
    const value = JSON.parse(sessionStorage.getItem(storageKey) || '{}');
    return { enabled: value.enabled === true, message: typeof value.message === 'string' ? value.message.slice(0, 500) : '' };
  } catch {
    return { enabled: false, message: '' };
  }
}

export function saveGiftPacking(enabled: boolean, message: string) {
  try { sessionStorage.setItem(storageKey, JSON.stringify({ enabled, message })); } catch { /* Storage may be disabled. */ }
}
