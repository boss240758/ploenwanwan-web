/**
 * ตัวควบคุมหลักของแอปพลิเคชัน "เพลินวันวาน"
 * - เริ่มต้น Trusted Types ทันที
 * - ไม่รับ URL Parameter/Hash แปลกปลอมมาประมวลผล (ล้างทิ้งอย่างปลอดภัย)
 * - ใช้ Pure DOM API 100% ควบคุมแถบ Accessibility และสลับมุมหน้าจอ
 */
import { APP_CONFIG, logDevError } from './config.js';
import { clearEl, createEl, setText } from './security/dom.js';
import { initTrustedTypes, toSafeScriptURL } from './security/trusted-types.js';
import { hasUntrustedUrlParams, validateViewName } from './security/validators.js';
import { loadPreferences, resetPreferences, savePreferences } from './services/storage.js';
import { stopSpeaking } from './services/speech.js';
import { createHomeView } from './views/home.js';
import { createVerifyView } from './views/verify.js';

const UPCOMING_VIEWS = Object.freeze({
  art: {
    badge: 'กำลังจัดเตรียมในระยะที่ 2 (Milestone 2)',
    title: 'มุมชมศิลป์และฟังเพลิน',
    description:
      'เร็วๆ นี้ท่านจะได้ชมความงดงามของลายไทย จิตรกรรมฝาผนัง และสถาปัตยกรรมทีละจุด พร้อมเสียงบรรยายช้าๆ และเสียงระนาดบรรเลงเบาๆ คลายเหงาครับ'
  },
  game: {
    badge: 'กำลังจัดเตรียมในระยะที่ 2 (Milestone 2)',
    title: 'มุมลับสมองวิถีไทย',
    description:
      'เร็วๆ นี้ท่านจะได้เพลิดเพลินกับเกมทายสุภาษิตคำพังเพยและทายลวดลายไทยแบบไม่จับเวลา ไม่กดดัน เพื่อช่วยบริหารความจำอย่างมีความสุขครับ'
  },
  wisdom: {
    badge: 'กำลังจัดเตรียมในระยะที่ 3 (Milestone 3)',
    title: 'มุมบันทึกเสียงภูมิปัญญา',
    description:
      'เร็วๆ นี้ท่านจะสามารถกดอัดเสียงเล่าเรื่องราววันวานหรือเคล็ดลับประจำบ้านเก็บไว้ในเครื่องของท่านเอง เพื่อเปิดให้ลูกหลานฟังได้อย่างปลอดภัยครับ'
  }
});

let currentPrefs = loadPreferences();
let currentView = 'home';

/**
 * ประกาศสถานะสำหรับโปรแกรมอ่านหน้าจอ (Screen Reader)
 * @param {string} message
 */
function announceStatus(message) {
  const liveEl = document.getElementById('live-status');
  if (!liveEl) {
    return;
  }
  setText(liveEl, '');
  window.setTimeout(() => {
    setText(liveEl, message);
  }, 40);
}

/**
 * ปรับใช้ค่า Accessibility กับทั้งหน้าจอและซิงก์สถานะปุ่มบนแถบเครื่องมือ
 * @param {{ fontSize: string, theme: string, speechRate: number }} prefs
 */
function applyPreferencesToUI(prefs) {
  currentPrefs = prefs;
  document.documentElement.dataset.fontSize = prefs.fontSize;
  document.documentElement.dataset.theme = prefs.theme;

  const fontButtons = document.querySelectorAll('[data-set-font]');
  fontButtons.forEach((btn) => {
    const isSelected = btn.getAttribute('data-set-font') === prefs.fontSize;
    btn.setAttribute('aria-pressed', isSelected ? 'true' : 'false');
  });

  const themeBtn = document.getElementById('btn-toggle-theme');
  if (themeBtn) {
    const isHighContrast = prefs.theme === 'high-contrast';
    themeBtn.setAttribute('aria-pressed', isHighContrast ? 'true' : 'false');
    setText(themeBtn, isHighContrast ? 'สีจอ: คอนทราสต์สูง' : 'สีจอ: กระดาษข่อย');
  }

  const rateBtn = document.getElementById('btn-toggle-speech-rate');
  if (rateBtn) {
    const isNormalSpeed = prefs.speechRate === 1.0;
    rateBtn.setAttribute('aria-pressed', isNormalSpeed ? 'true' : 'false');
    setText(rateBtn, isNormalSpeed ? 'เสียงอ่าน: ปกติ' : 'เสียงอ่าน: ช้าสบายๆ');
  }
}

/**
 * สร้างหน้าจอแจ้งสถานะอย่างสุภาพสำหรับมุมที่จะเปิดใน Milestone 2 และ 3
 * @param {'art' | 'game' | 'wisdom'} viewKey
 * @returns {HTMLElement}
 */
function createUpcomingView(viewKey) {
  const info = UPCOMING_VIEWS[viewKey] || UPCOMING_VIEWS.art;
  const btnBack = createEl('button', {
    className: 'btn btn-primary',
    text: 'กลับไปหน้าแรกและสร้างการ์ดสวัสดี',
    attrs: { type: 'button' }
  });

  btnBack.addEventListener('click', () => {
    navigateToView('home');
  });

  return createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'upcoming-heading' }
    },
    [
      createEl('span', { className: 'badge', text: info.badge }),
      createEl('h2', { id: 'upcoming-heading', className: 'section-title', text: info.title }),
      createEl('p', { className: 'body-text', text: info.description }),
      createEl('div', { className: 'btn-group' }, [btnBack])
    ]
  );
}

/**
 * สลับมุมหน้าจออย่างปลอดภัยผ่าน Allowlist
 * @param {string} requestedView
 * @param {boolean} [shouldFocusMain]
 */
function navigateToView(requestedView, shouldFocusMain = true) {
  const safeView = validateViewName(requestedView);
  stopSpeaking();
  currentView = safeView;

  const mainEl = document.getElementById('main-content');
  if (!mainEl) {
    return;
  }

  clearEl(mainEl);

  if (safeView === 'home') {
    mainEl.appendChild(
      createHomeView({
        getSpeechRate: () => currentPrefs.speechRate,
        announce: announceStatus
      })
    );
  } else if (safeView === 'verify') {
    mainEl.appendChild(
      createVerifyView({
        onResetPrefs: () => {
          const result = resetPreferences();
          applyPreferencesToUI(result.prefs);
          announceStatus('คืนค่าขนาดตัวอักษรและสีหน้าจอเป็นค่าเริ่มต้นแล้วครับ');
        },
        onGoHome: () => navigateToView('home')
      })
    );
  } else {
    mainEl.appendChild(createUpcomingView(safeView));
  }

  // อัปเดตปุ่มเมนูด้านล่าง
  const navButtons = document.querySelectorAll('.bottom-nav__btn');
  navButtons.forEach((btn) => {
    const viewName = btn.getAttribute('data-view');
    if (viewName === safeView) {
      btn.setAttribute('aria-current', 'page');
    } else {
      btn.removeAttribute('aria-current');
    }
  });

  const verifyBtn = document.getElementById('btn-open-verify');
  if (verifyBtn) {
    verifyBtn.setAttribute('aria-pressed', safeView === 'verify' ? 'true' : 'false');
  }

  window.scrollTo({ top: 0, behavior: 'auto' });
  if (shouldFocusMain) {
    mainEl.focus({ preventScroll: true });
  }
}

/**
 * ผูกเหตุการณ์ให้แถบ Accessibility และปุ่มนำทางทั้งหมด (ไม่ใช้ inline event handler)
 */
function bindGlobalControls() {
  const fontButtons = document.querySelectorAll('[data-set-font]');
  fontButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextSize = btn.getAttribute('data-set-font');
      const { prefs } = savePreferences({ fontSize: nextSize });
      applyPreferencesToUI(prefs);
      announceStatus('ปรับขนาดตัวอักษรเรียบร้อยแล้วครับ');
    });
  });

  const themeBtn = document.getElementById('btn-toggle-theme');
  if (themeBtn) {
    themeBtn.addEventListener('click', () => {
      const nextTheme = currentPrefs.theme === 'khoy' ? 'high-contrast' : 'khoy';
      const { prefs } = savePreferences({ theme: nextTheme });
      applyPreferencesToUI(prefs);
      announceStatus(
        prefs.theme === 'high-contrast'
          ? 'เปลี่ยนเป็นโหมดสีคอนทราสต์สูงแล้วครับ'
          : 'เปลี่ยนเป็นโหมดสีกระดาษข่อยสบายตาแล้วครับ'
      );
    });
  }

  const rateBtn = document.getElementById('btn-toggle-speech-rate');
  if (rateBtn) {
    rateBtn.addEventListener('click', () => {
      const nextRate = currentPrefs.speechRate === 0.75 ? 1.0 : 0.75;
      const { prefs } = savePreferences({ speechRate: nextRate });
      applyPreferencesToUI(prefs);
      announceStatus(
        prefs.speechRate === 0.75 ? 'ตั้งความเร็วเสียงอ่านเป็นช้าสบายๆ แล้วครับ' : 'ตั้งความเร็วเสียงอ่านเป็นปกติแล้วครับ'
      );
    });
  }

  const viewTriggers = document.querySelectorAll('[data-view]');
  viewTriggers.forEach((btn) => {
    btn.addEventListener('click', () => {
      const targetView = btn.getAttribute('data-view');
      navigateToView(targetView, true);
    });
  });
}

/**
 * ล้าง URL Parameter/Hash ที่ไม่น่าเชื่อถือ เพื่อป้องกัน DOM XSS และ Open Redirect
 */
function neutralizeUntrustedUrl() {
  if (hasUntrustedUrlParams(window.location.search, window.location.hash)) {
    try {
      window.history.replaceState(null, '', window.location.pathname || '/');
    } catch (error) {
      logDevError('Unable to clean URL parameters', error);
    }
  }
}

/**
 * ลงทะเบียน Service Worker ด้วย TrustedScriptURL และจำกัด scope อยู่ที่ '/'
 */
function registerServiceWorker() {
  if (!('serviceWorker' in navigator)) {
    return;
  }

  window.addEventListener('load', () => {
    try {
      const safeSwUrl = toSafeScriptURL('/sw.js');
      navigator.serviceWorker.register(safeSwUrl, { scope: '/' }).catch((error) => {
        logDevError('Service Worker registration failed', error);
      });
    } catch (error) {
      logDevError('TrustedScriptURL creation failed for Service Worker', error);
    }
  });
}

/**
 * จุดเริ่มต้นของแอปพลิเคชัน เพลินวันวาน
 */
function bootstrap() {
  initTrustedTypes();
  neutralizeUntrustedUrl();
  applyPreferencesToUI(currentPrefs);
  bindGlobalControls();
  navigateToView(currentView, false);
  registerServiceWorker();
}

try {
  bootstrap();
} catch (error) {
  logDevError(`${APP_CONFIG.APP_NAME} bootstrap error`, error);
  const mainEl = document.getElementById('main-content');
  if (mainEl) {
    clearEl(mainEl);
    mainEl.appendChild(
      createEl('section', { className: 'card card--notice' }, [
        createEl('h2', { className: 'section-title', text: 'ขออภัยครับ ไม่สามารถเปิดหน้าจอได้ในขณะนี้' }),
        createEl('p', {
          className: 'body-text',
          text: 'กรุณาลองรีเฟรชหน้าเว็บใหม่อีกครั้งนะครับ'
        })
      ])
    );
  }
}
