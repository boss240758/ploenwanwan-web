/**
 * บริการจัดเก็บค่าตั้งค่า Accessibility ในเครื่องผู้ใช้ (localStorage)
 * - ไม่เก็บข้อมูลส่วนบุคคล (PII) และไม่เก็บ Secret ใดๆ
 * - ทุกข้อมูลที่อ่านจาก localStorage ต้องผ่าน safeJsonParse และ validatePreferences เสมอ
 */
import { APP_CONFIG, logDevError } from '../config.js';
import { DEFAULT_PREFS, safeJsonParse, validatePreferences } from '../security/validators.js';

/**
 * ตรวจสอบว่าเบราว์เซอร์อนุญาตให้ใช้ localStorage หรือไม่
 * @returns {boolean}
 */
export function isStorageAvailable() {
  if (typeof window === 'undefined' || !window.localStorage) {
    return false;
  }
  try {
    const probeKey = '__ploenwanwan_probe__';
    window.localStorage.setItem(probeKey, '1');
    window.localStorage.removeItem(probeKey);
    return true;
  } catch (error) {
    logDevError('localStorage availability check failed', error);
    return false;
  }
}

/**
 * อ่านค่าตั้งค่า Accessibility จากเครื่อง พร้อมคัดกรองตาม Schema เสมอ
 * @returns {{ fontSize: string, theme: string, speechRate: number }}
 */
export function loadPreferences() {
  const fallback = { ...DEFAULT_PREFS };
  if (typeof window === 'undefined' || !window.localStorage) {
    return fallback;
  }

  try {
    const raw = window.localStorage.getItem(APP_CONFIG.STORAGE_KEY_PREFS);
    if (!raw) {
      return fallback;
    }
    const parsed = safeJsonParse(raw);
    return validatePreferences(parsed);
  } catch (error) {
    logDevError('Failed to load preferences', error);
    return fallback;
  }
}

/**
 * บันทึกค่าตั้งค่า Accessibility ที่ผ่านการตรวจสอบแล้วลงในเครื่อง
 * @param {Partial<{ fontSize: string, theme: string, speechRate: number }>} nextPrefs
 * @returns {{ ok: boolean, prefs: { fontSize: string, theme: string, speechRate: number } }}
 */
export function savePreferences(nextPrefs) {
  const current = loadPreferences();
  const validated = validatePreferences({ ...current, ...(nextPrefs || {}) });

  if (typeof window === 'undefined' || !window.localStorage) {
    return { ok: false, prefs: validated };
  }

  try {
    const serialized = JSON.stringify(validated);
    if (serialized.length > APP_CONFIG.LIMITS.MAX_STORAGE_BYTES) {
      return { ok: false, prefs: validated };
    }
    window.localStorage.setItem(APP_CONFIG.STORAGE_KEY_PREFS, serialized);
    return { ok: true, prefs: validated };
  } catch (error) {
    logDevError('Failed to save preferences', error);
    return { ok: false, prefs: validated };
  }
}

/**
 * คืนค่าตั้งค่าทั้งหมดกลับเป็นค่าเริ่มต้นที่สบายตา
 * @returns {{ ok: boolean, prefs: { fontSize: string, theme: string, speechRate: number } }}
 */
export function resetPreferences() {
  const defaults = { ...DEFAULT_PREFS };
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      window.localStorage.removeItem(APP_CONFIG.STORAGE_KEY_PREFS);
      return { ok: true, prefs: defaults };
    } catch (error) {
      logDevError('Failed to reset preferences', error);
    }
  }
  return { ok: false, prefs: defaults };
}
