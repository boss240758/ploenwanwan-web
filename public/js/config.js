/**
 * ค่ากลางของแอปพลิเคชัน "เพลินวันวาน"
 * ล็อกด้วย Object.freeze เพื่อป้องกันการดัดแปลงค่าระหว่างทำงาน
 */

export const APP_CONFIG = Object.freeze({
  APP_NAME: 'เพลินวันวาน',
  APP_TAGLINE: 'สุนทรียะไทย คลายเหงา เพลินใจวัยเก๋า',
  APP_VERSION: '0.1.0-m1',
  OFFICIAL_HOSTNAME: 'ploenwanwan.pages.dev',
  DEV_HOSTNAMES: Object.freeze(['localhost', '127.0.0.1']),
  STORAGE_KEY_PREFS: 'ploenwanwan_prefs_v1',
  TRUSTED_TYPES_POLICY_NAME: 'ploenwanwan-policy',
  ALLOWED_SW_PATHS: Object.freeze(['/sw.js']),
  LIMITS: Object.freeze({
    MAX_STORAGE_BYTES: 4096,
    MAX_CARD_TEXT_LENGTH: 120,
    MAX_NOTE_TITLE_LENGTH: 60
  })
});

/**
 * ตรวจสอบว่ากำลังรันอยู่ในโหมดพัฒนา (localhost) หรือไม่
 * @returns {boolean}
 */
export function isDevMode() {
  if (typeof window === 'undefined' || !window.location) {
    return false;
  }
  return APP_CONFIG.DEV_HOSTNAMES.includes(window.location.hostname);
}

/**
 * บันทึกข้อผิดพลาดเชิงเทคนิคเฉพาะในโหมดพัฒนาเท่านั้น
 * ห้ามนำข้อความ Error ภายในระบบไปแสดงบนหน้าจอผู้ใช้งานจริง
 * @param {string} context
 * @param {unknown} error
 */
export function logDevError(context, error) {
  if (isDevMode() && typeof console !== 'undefined' && typeof console.error === 'function') {
    console.error(`[เพลินวันวาน:DEV] ${context}`, error);
  }
}
