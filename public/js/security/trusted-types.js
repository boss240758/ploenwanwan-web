/**
 * นโยบาย Trusted Types (Defense in Depth กัน DOM-based XSS)
 * อนุญาตเฉพาะ createScriptURL สำหรับ Service Worker ของแอปเองเท่านั้น
 * และปฏิเสธ createHTML / createScript ทุกกรณี
 */
import { APP_CONFIG, logDevError } from '../config.js';

let activePolicy = null;

/**
 * เริ่มต้นสร้าง Trusted Types Policy (รองรับเบราว์เซอร์ตระกูล Chromium)
 * @returns {object | null}
 */
export function initTrustedTypes() {
  if (activePolicy) {
    return activePolicy;
  }

  if (typeof window === 'undefined' || !window.trustedTypes || typeof window.trustedTypes.createPolicy !== 'function') {
    return null;
  }

  try {
    activePolicy = window.trustedTypes.createPolicy(APP_CONFIG.TRUSTED_TYPES_POLICY_NAME, {
      createHTML() {
        throw new TypeError('ไม่อนุญาตให้สร้าง HTML แบบไดนามิก กรุณาใช้ Pure DOM API เท่านั้น');
      },
      createScript() {
        throw new TypeError('ไม่อนุญาตให้สร้าง Script แบบไดนามิก');
      },
      createScriptURL(inputUrl) {
        if (typeof inputUrl !== 'string' || !APP_CONFIG.ALLOWED_SW_PATHS.includes(inputUrl)) {
          throw new TypeError('ไม่อนุญาตให้โหลดสคริปต์นอกรายการที่กำหนด');
        }
        return inputUrl;
      }
    });
  } catch (error) {
    logDevError('TrustedTypes initialization failed', error);
    activePolicy = null;
  }

  return activePolicy;
}

/**
 * แปลงเส้นทาง Service Worker ให้ผ่านการตรวจสอบ TrustedScriptURL
 * @param {string} scriptPath
 * @returns {string | TrustedScriptURL}
 */
export function toSafeScriptURL(scriptPath) {
  if (typeof scriptPath !== 'string' || !APP_CONFIG.ALLOWED_SW_PATHS.includes(scriptPath)) {
    throw new TypeError('เส้นทางสคริปต์ไม่ผ่านรายการอนุญาต');
  }

  const policy = initTrustedTypes();
  if (policy && typeof policy.createScriptURL === 'function') {
    return policy.createScriptURL(scriptPath);
  }

  return scriptPath;
}
