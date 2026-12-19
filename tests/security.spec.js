import { test, expect } from '@playwright/test';

/**
 * ชุดทดสอบความปลอดภัยอัตโนมัติ (Strict CSP & Trusted Types เปิดทำงานเต็มรูปแบบ 100%)
 * ทดสอบตามเกณฑ์ OWASP Top 10 / ASVS สำหรับแอป เพลินวันวาน
 */
test.describe('Security Controls - เพลินวันวาน', () => {
  test('1. ส่ง Security Headers ครบตามข้อกำหนด และป้องกันการเข้าถึงไฟล์ระบบ/Path Traversal', async ({ request }) => {
    const res = await request.get('/');
    expect(res.status()).toBe(200);

    const headers = res.headers();
    const csp = headers['content-security-policy'] || '';

    // ตรวจสอบ Strict CSP และ Trusted Types
    expect(csp).toContain("default-src 'self'");
    expect(csp).toContain("script-src 'self'");
    expect(csp).toContain("style-src 'self'");
    expect(csp).toContain("object-src 'none'");
    expect(csp).toContain("base-uri 'none'");
    expect(csp).toContain("frame-ancestors 'none'");
    expect(csp).toContain("form-action 'self'");
    expect(csp).toContain("require-trusted-types-for 'script'");
    expect(csp).not.toContain('unsafe-inline');
    expect(csp).not.toContain('unsafe-eval');

    // ตรวจสอบ Security Headers บังคับทั้งหมด
    expect(headers['strict-transport-security']).toContain('max-age=63072000');
    expect(headers['strict-transport-security']).toContain('includeSubDomains');
    expect(headers['strict-transport-security']).toContain('preload');
    expect(headers['x-content-type-options']).toBe('nosniff');
    expect(headers['x-frame-options']).toBe('DENY');
    expect(headers['referrer-policy']).toBe('no-referrer');
    expect(headers['permissions-policy']).toContain('microphone=(self)');
    expect(headers['permissions-policy']).toContain('camera=()');
    expect(headers['permissions-policy']).toContain('geolocation=()');
    expect(headers['permissions-policy']).toContain('payment=()');
    expect(headers['cross-origin-opener-policy']).toBe('same-origin');
    expect(headers['cross-origin-resource-policy']).toBe('same-origin');
    expect(headers['cross-origin-embedder-policy']).toBe('require-corp');

    // ห้ามเปิดอ่านไฟล์ _headers โดยตรง และป้องกัน Path Traversal
    const headersFileRes = await request.get('/_headers');
    expect(headersFileRes.status()).toBe(403);

    const traversalRes = await request.get('/..%2Fpackage.json');
    expect([400, 403, 404]).toContain(traversalRes.status());
  });

  test('2. ป้องกัน XSS เมื่อผู้ใช้ป้อน Payload อันตรายในช่องข้อความการ์ดสวัสดี', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.goto('/');

    const xssPayloads = [
      '<img src=x onerror=window.__xssTriggered=1>',
      '<script>window.__xssTriggered=2</script>',
      '"><svg/onload=window.__xssTriggered=3>'
    ];

    const input = page.locator('#custom-greeting-input');
    for (const payload of xssPayloads) {
      await input.fill(payload);

      const triggered = await page.evaluate(() => window.__xssTriggered);
      expect(triggered).toBeUndefined();

      // ข้อความแสดงตัวอย่างต้องเป็น Text Node ธรรมดา ไม่มีแท็ก HTML ลูกหลุดเข้ามา
      const previewEl = page.locator('#card-preview-text');
      const childElementCount = await previewEl.evaluate((el) => el.children.length);
      expect(childElementCount).toBe(0);
    }

    expect(pageErrors).toEqual([]);
  });

  test('3. ล้าง URL Parameter / Hash อันตรายอัตโนมัติ ป้องกัน Open Redirect และ DOM XSS', async ({ page }) => {
    await page.goto('/?next=https://evil.example&q=%3Cscript%3Ewindow.__xssUrl=1%3C/script%3E#javascript:alert(1)');

    const urlState = await page.evaluate(() => ({
      hostname: window.location.hostname,
      search: window.location.search,
      hash: window.location.hash,
      xssUrl: window.__xssUrl
    }));

    expect(urlState.hostname).toBe('127.0.0.1');
    expect(urlState.search).toBe('');
    expect(urlState.hash).toBe('');
    expect(urlState.xssUrl).toBeUndefined();
  });

  test('4. พิสูจน์ว่า Strict CSP บล็อก eval(), new Function() และบล็อกการฉีด inline <script> จริง', async ({ page }) => {
    await page.goto('/');

    // รันผ่าน setTimeout เพื่อให้หลุดจากบริบท DevTools Console ของ Playwright และบังคับใช้ CSP หน้าเว็บจริง
    const evalResult = await page.evaluate(
      () =>
        new Promise((resolve) => {
          window.setTimeout(() => {
            let evalBlocked = false;
            let fnBlocked = false;

            try {
              // eslint-disable-next-line no-eval
              window.eval('window.__evalRan = true');
            } catch {
              evalBlocked = true;
            }

            try {
              // eslint-disable-next-line no-new-func
              const fn = new Function('window.__fnRan = true');
              fn();
            } catch {
              fnBlocked = true;
            }

            resolve({
              evalBlocked,
              fnBlocked,
              evalRan: Boolean(window.__evalRan),
              fnRan: Boolean(window.__fnRan)
            });
          }, 0);
        })
    );

    expect(evalResult.evalBlocked).toBe(true);
    expect(evalResult.fnBlocked).toBe(true);
    expect(evalResult.evalRan).toBe(false);
    expect(evalResult.fnRan).toBe(false);

    // ทดสอบฉีด inline <script> ต้องถูก Trusted Types หรือ CSP บล็อก
    const inlineResult = await page.evaluate(() => {
      let violationFired = false;
      const listener = () => {
        violationFired = true;
      };
      document.addEventListener('securitypolicyviolation', listener, { once: true });

      let threwError = false;
      try {
        const s = document.createElement('script');
        s.textContent = 'window.__inlineRan = true;';
        document.head.appendChild(s);
      } catch {
        threwError = true;
      }

      return {
        threwError,
        violationFired,
        inlineRan: Boolean(window.__inlineRan)
      };
    });

    expect(inlineResult.inlineRan).toBe(false);
    expect(inlineResult.threwError || inlineResult.violationFired).toBe(true);
  });

  test('5. พิสูจน์ว่า Trusted Types บล็อกการกำหนดค่า innerHTML จริง', async ({ page }) => {
    await page.goto('/');

    const ttResult = await page.evaluate(() => {
      const hasTrustedTypes = Boolean(window.trustedTypes);
      let blockedInnerHtml = false;
      let errorName = '';

      try {
        const probe = document.createElement('div');
        probe.innerHTML = '<img src=x onerror=window.__ttXss=1>';
      } catch (err) {
        blockedInnerHtml = true;
        errorName = err.name;
      }

      return {
        hasTrustedTypes,
        blockedInnerHtml,
        errorName,
        ttXss: window.__ttXss
      };
    });

    expect(ttResult.hasTrustedTypes).toBe(true);
    expect(ttResult.blockedInnerHtml).toBe(true);
    expect(ttResult.errorName).toBe('TypeError');
    expect(ttResult.ttXss).toBeUndefined();
  });

  test('6. รับมือข้อมูลเสียหายและ Prototype Pollution ใน localStorage ได้อย่างปลอดภัย', async ({ page }) => {
    const pageErrors = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));

    await page.addInitScript(() => {
      window.localStorage.setItem(
        'ploenwanwan_prefs_v1',
        '{"fontSize":"<script>alert(1)</script>","theme":"malicious","speechRate":99,"__proto__":{"polluted":true}}'
      );
    });

    await page.goto('/');

    const state = await page.evaluate(() => ({
      fontSize: document.documentElement.dataset.fontSize,
      theme: document.documentElement.dataset.theme,
      polluted: ({}).polluted
    }));

    expect(state.fontSize).toBe('large');
    expect(state.theme).toBe('khoy');
    expect(state.polluted).toBeUndefined();
    expect(pageErrors).toEqual([]);
  });

  test('7. ไม่มีการเรียกเครือข่ายภายนอก (Zero Third-Party) และหน้าตรวจเว็บจริงไม่ขอข้อมูลส่วนตัว', async ({ page }) => {
    const externalRequests = [];
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:4173/') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    await page.goto('/');
    await page.click('#btn-open-verify');

    await expect(page.locator('#official-hostname-display')).toHaveText('ploenwanwan.pages.dev');
    await expect(page.locator('#current-hostname-display')).toHaveText('127.0.0.1');

    // ยืนยันว่าไม่มีช่องกรอกรหัสผ่านในทุกหน้าจอ
    expect(await page.locator('input[type="password"]').count()).toBe(0);
    expect(externalRequests).toEqual([]);
  });
  test('8. มุมชมศิลป์และมุมลับสมองทำงานปลอดเครือข่ายภายนอก ไม่มี Error และไม่ละเมิด Strict CSP', async ({ page }) => {
    const pageErrors = [];
    const externalRequests = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:4173/') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    await page.goto('/');

    // ทดสอบมุมชมศิลป์
    await page.click('.bottom-nav__btn[data-view="art"]');
    await expect(page.locator('#art-tour-heading')).toBeVisible();
    await expect(page.locator('#art-tour-canvas')).toBeVisible();
    await page.click('#btn-art-next');
    await expect(page.locator('#art-tour-heading')).toContainText('ลายประจำยาม');
    await page.click('#btn-art-ambient');
    await page.click('#btn-art-ambient');

    // ทดสอบมุมลับสมองทั้ง 2 หมวด
    await page.click('.bottom-nav__btn[data-view="game"]');
    await expect(page.locator('#game-main-heading')).toBeVisible();
    await page.locator('.game-choice-btn').first().click();
    await expect(page.locator('#game-feedback-box')).toBeVisible();

    await page.click('#btn-mode-patterns');
    await expect(page.locator('#game-motif-canvas')).toBeVisible();

    expect(pageErrors).toEqual([]);
    expect(externalRequests).toEqual([]);
  });
  test('9. มุมภูมิปัญญาไม่ขอสิทธิ์ไมโครโฟนอัตโนมัติ มีกล่องอธิบายก่อนขอสิทธิ์ ป้องกัน XSS และรับมือ IndexedDB เสียหายได้', async ({ page }) => {
    const pageErrors = [];
    const externalRequests = [];
    page.on('pageerror', (err) => pageErrors.push(err.message));
    page.on('request', (req) => {
      const url = req.url();
      if (!url.startsWith('http://127.0.0.1:4173/') && !url.startsWith('data:') && !url.startsWith('blob:')) {
        externalRequests.push(url);
      }
    });

    // ดักจับว่า getUserMedia ห้ามถูกเรียกตอนเปิดหน้าหรือเปลี่ยนแท็บโดยไม่ได้รับการยืนยัน
    await page.addInitScript(() => {
      window.__micRequestedCount = 0;
      if (navigator.mediaDevices && navigator.mediaDevices.getUserMedia) {
        const orig = navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
        navigator.mediaDevices.getUserMedia = (...args) => {
          window.__micRequestedCount += 1;
          return orig(...args);
        };
      }
    });

    await page.goto('/');
    await page.click('.bottom-nav__btn[data-view="wisdom"]');
    await expect(page.locator('#wisdom-main-heading')).toBeVisible();

    // ยืนยันว่ายังไม่ขอสิทธิ์ไมโครโฟนอัตโนมัติ
    expect(await page.evaluate(() => window.__micRequestedCount)).toBe(0);

    // กดปุ่มอัดเสียงครั้งแรก ต้องแสดงกล่องคำอธิบายภาษาไทยก่อน และยังไม่เรียก getUserMedia
    await page.click('#btn-wisdom-prepare-record');
    await expect(page.locator('#mic-consent-box')).toBeVisible();
    expect(await page.evaluate(() => window.__micRequestedCount)).toBe(0);

    // ป้อน XSS payload ในช่องตั้งชื่อเรื่อง
    await page.fill('#wisdom-title-input', '<img src=x onerror=window.__wisdomInputXss=1>');
    expect(await page.evaluate(() => window.__wisdomInputXss)).toBeUndefined();

    // จำลองข้อมูลเสียหายและข้อมูลที่มี XSS Payload อยู่ใน IndexedDB โดยตรง
    await page.evaluate(
      () =>
        new Promise((resolve, reject) => {
          const req = window.indexedDB.open('ploenwanwan-wisdom-db', 1);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('voice-notes')) {
              db.createObjectStore('voice-notes', { keyPath: 'id' });
            }
          };
          req.onsuccess = () => {
            const db = req.result;
            const tx = db.transaction('voice-notes', 'readwrite');
            const store = tx.objectStore('voice-notes');
            // เรคคอร์ดเสียหาย (ไม่มี Blob และ id อันตราย)
            store.put({ id: 'bad<script>', title: 'corrupt', audioBlob: 'not-a-blob' });
            // เรคคอร์ดที่ถูกต้องแต่ชื่อมี XSS Payload
            store.put({
              id: 'note-test-xss-1',
              title: '<img src=x onerror=window.__idbXss=1>',
              promptTopic: 'เล่าเรื่องตามใจฉัน',
              createdAt: Date.now(),
              durationSec: 12,
              mimeType: 'audio/webm',
              audioBlob: new Blob(['mock-audio-bytes'], { type: 'audio/webm' })
            });
            tx.oncomplete = () => {
              db.close();
              resolve();
            };
            tx.onerror = () => reject(tx.error);
          };
          req.onerror = () => reject(req.error);
        })
    );

    // เปิดมุมภูมิปัญญาใหม่อีกครั้งเพื่ออ่านข้อมูลจาก IndexedDB
    await page.click('.bottom-nav__btn[data-view="home"]');
    await page.click('.bottom-nav__btn[data-view="wisdom"]');

    const voiceTitle = page.locator('.voice-item__title').first();
    await expect(voiceTitle).toBeVisible();
    await expect(voiceTitle).toHaveText('<img src=x onerror=window.__idbXss=1>');
    expect(await voiceTitle.evaluate((el) => el.children.length)).toBe(0);
    expect(await page.evaluate(() => window.__idbXss)).toBeUndefined();

    // ต้องมีเฉพาะเรคคอร์ดที่ผ่าน Schema Validation 1 รายการ (ข้ามเรคคอร์ดเสียหาย)
    expect(await page.locator('.voice-item').count()).toBe(1);
    expect(pageErrors).toEqual([]);
    expect(externalRequests).toEqual([]);
  });
});
