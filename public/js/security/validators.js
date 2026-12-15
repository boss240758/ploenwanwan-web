/**
 * ชุดตรวจสอบและคัดกรองข้อมูล (Input & Local Data Validation)
 * ทุกข้อมูลที่มาจาก localStorage, IndexedDB, ผู้ใช้ หรือ URL ต้องผ่านไฟล์นี้ก่อนใช้งานเสมอ
 */
import { APP_CONFIG } from '../config.js';

export const ALLOWED_FONT_SIZES = Object.freeze(['large', 'xlarge', 'xxlarge']);
export const ALLOWED_THEMES = Object.freeze(['khoy', 'high-contrast']);
export const ALLOWED_SPEECH_RATES = Object.freeze([0.75, 1.0]);
export const ALLOWED_VIEWS = Object.freeze(['home', 'art', 'game', 'wisdom', 'verify']);

export const DEFAULT_PREFS = Object.freeze({
  fontSize: 'large',
  theme: 'khoy',
  speechRate: 0.75
});

/**
 * แปลง JSON อย่างปลอดภัยพร้อมจำกัดขนาดข้อมูล ป้องกันหน่วยความจำเต็มหรือข้อมูลเสียหาย
 * @param {unknown} rawString
 * @param {number} [maxBytes]
 * @returns {unknown | null}
 */
export function safeJsonParse(rawString, maxBytes = APP_CONFIG.LIMITS.MAX_STORAGE_BYTES) {
  if (typeof rawString !== 'string' || rawString.length === 0 || rawString.length > maxBytes) {
    return null;
  }

  try {
    return JSON.parse(rawString);
  } catch {
    return null;
  }
}

/**
 * ตรวจสอบและคืนค่าการตั้งค่า Accessibility ที่ถูกต้องตาม Schema เสมอ
 * ป้องกัน Prototype Pollution และค่าผิดปกติจาก localStorage ที่ถูกดัดแปลง
 * @param {unknown} raw
 * @returns {{ fontSize: string, theme: string, speechRate: number }}
 */
export function validatePreferences(raw) {
  const safe = {
    fontSize: DEFAULT_PREFS.fontSize,
    theme: DEFAULT_PREFS.theme,
    speechRate: DEFAULT_PREFS.speechRate
  };

  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return safe;
  }

  if (Object.prototype.hasOwnProperty.call(raw, 'fontSize') && ALLOWED_FONT_SIZES.includes(raw.fontSize)) {
    safe.fontSize = raw.fontSize;
  }

  if (Object.prototype.hasOwnProperty.call(raw, 'theme') && ALLOWED_THEMES.includes(raw.theme)) {
    safe.theme = raw.theme;
  }

  if (Object.prototype.hasOwnProperty.call(raw, 'speechRate')) {
    const rate = Number(raw.speechRate);
    if (ALLOWED_SPEECH_RATES.includes(rate)) {
      safe.speechRate = rate;
    }
  }

  return safe;
}

/**
 * คัดกรองข้อความธรรมดา: ลบอักขระควบคุม/อักขระหลอกทิศทาง (Bidi Override) และจำกัดความยาว
 * หมายเหตุ: การกัน XSS หลักยังคงใช้ textContent / Canvas fillText เสมอ
 * @param {unknown} input
 * @param {number} [maxLength]
 * @returns {string}
 */
export function sanitizePlainText(input, maxLength = APP_CONFIG.LIMITS.MAX_CARD_TEXT_LENGTH) {
  if (typeof input !== 'string') {
    return '';
  }

  // ลบอักขระควบคุม (Control chars) และอักขระ Bidi Override ที่อาจใช้หลอกสายตา
  const cleaned = input
    .replace(/[\u0000-\u001F\u007F-\u009F]/g, ' ')
    .replace(/[\u202A-\u202E\u2066-\u2069]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  // ตัดความยาวอย่างปลอดภัยกับอักขระ Unicode/สระภาษาไทย
  const chars = Array.from(cleaned);
  if (chars.length > maxLength) {
    return chars.slice(0, maxLength).join('');
  }
  return cleaned;
}

/**
 * ตรวจสอบชื่อหน้าจอ (View) ตาม Allowlist เพื่อป้องกันการนำค่าแปลกปลอมมาสลับหน้า
 * @param {unknown} viewName
 * @returns {string}
 */
export function validateViewName(viewName) {
  if (typeof viewName === 'string' && ALLOWED_VIEWS.includes(viewName)) {
    return viewName;
  }
  return 'home';
}

/**
 * ตรวจสอบลิงก์ภายนอก อนุญาตเฉพาะโปรโตคอล https: เท่านั้น (ป้องกัน javascript: / data: / open redirect)
 * @param {unknown} urlString
 * @returns {boolean}
 */
export function isSafeExternalUrl(urlString) {
  if (typeof urlString !== 'string') {
    return false;
  }
  try {
    const parsed = new URL(urlString);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

/**
 * ตรวจสอบว่ามี Query Parameter หรือ Hash ที่ไม่ได้รับอนุญาตติดมากับ URL หรือไม่
 * @param {string} search
 * @param {string} hash
 * @returns {boolean}
 */
export function hasUntrustedUrlParams(search = '', hash = '') {
  const hasSearch = typeof search === 'string' && search.trim().length > 0;
  const hasHash = typeof hash === 'string' && hash.trim().length > 0 && hash !== '#main-content';
  return hasSearch || hasHash;
}

/**
 * ตรวจสอบสถานะโดเมนปัจจุบันเทียบกับโดเมนทางการของแอป (ป้องกันเว็บปลอม/มิจฉาชีพ)
 * @param {string} currentHostname
 * @param {string} [officialHostname]
 * @param {readonly string[]} [devHostnames]
 * @returns {'official' | 'dev' | 'unverified'}
 */
export function verifyCurrentHostname(
  currentHostname,
  officialHostname = APP_CONFIG.OFFICIAL_HOSTNAME,
  devHostnames = APP_CONFIG.DEV_HOSTNAMES
) {
  const normalized = typeof currentHostname === 'string' ? currentHostname.toLowerCase().trim() : '';
  if (normalized === officialHostname.toLowerCase()) {
    return 'official';
  }
  if (devHostnames.includes(normalized)) {
    return 'dev';
  }
  return 'unverified';
}
