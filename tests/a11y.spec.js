import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

/**
 * ชุดทดสอบ Accessibility อัตโนมัติสำหรับผู้สูงอายุ (WCAG 2.1 AA/AAA + Touch Target >= 56x56 px)
 * หมายเหตุ: เปิด bypassCSP เฉพาะในไฟล์ทดสอบ a11y นี้เพื่อให้ @axe-core/playwright
 * ฉีดตัววิเคราะห์เข้าหน้าจอได้ (ส่วน tests/security.spec.js บังคับ Strict CSP เต็มรูปแบบ 100%)
 */
test.use({ bypassCSP: true });

test.describe('Senior-First Accessibility - เพลินวันวาน', () => {
  test('1. หน้าแรกโหมดกระดาษข่อยผ่านการตรวจ axe-core (รวมคอนทราสต์ WCAG AAA) เป็น 0 ข้อผิดพลาด', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#home-welcome-heading')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test('2. โหมดสีคอนทราสต์สูงพิเศษผ่านการตรวจ axe-core เป็น 0 ข้อผิดพลาด', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-toggle-theme');
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'high-contrast');

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test('3. หน้าเกี่ยวกับและตรวจเว็บจริงผ่านการตรวจ axe-core เป็น 0 ข้อผิดพลาด', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-open-verify');
    await expect(page.locator('#verify-page-heading')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();

    expect(results.violations).toEqual([]);
  });

  test('4. ปุ่มกดทุกปุ่มที่มองเห็นบนหน้าจอมีขนาดไม่ต่ำกว่า 56x56 px (รองรับผู้สูงอายุ)', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('#home-welcome-heading')).toBeVisible();

    const smallButtons = await page.evaluate(() => {
      const buttons = Array.from(document.querySelectorAll('button'));
      const failed = [];
      for (const btn of buttons) {
        const rect = btn.getBoundingClientRect();
        if (rect.width === 0 && rect.height === 0) {
          continue;
        }
        // เผื่อค่าทศนิยมจากการย่อขยายพิกเซล 0.5px
        if (rect.width < 55.5 || rect.height < 55.5) {
          failed.push({
            text: (btn.textContent || '').trim(),
            width: Math.round(rect.width),
            height: Math.round(rect.height)
          });
        }
      }
      return failed;
    });

    expect(smallButtons).toEqual([]);
  });

  test('5. ปรับขนาดตัวอักษร 3 ระดับ (ก / ก+ / ก++) ขยายใหญ่ขึ้นจริงและจำค่าหลังรีเฟรช', async ({ page }) => {
    await page.goto('/');

    const getBodyFontSize = () =>
      page.evaluate(() => parseFloat(window.getComputedStyle(document.body).fontSize));

    const sizeLarge = await getBodyFontSize();

    await page.click('[data-set-font="xlarge"]');
    const sizeXLarge = await getBodyFontSize();
    expect(sizeXLarge).toBeGreaterThan(sizeLarge);

    await page.click('[data-set-font="xxlarge"]');
    const sizeXXLarge = await getBodyFontSize();
    expect(sizeXXLarge).toBeGreaterThan(sizeXLarge);

    // รีเฟรชหน้าเว็บแล้วต้องยังจำค่าขนาดตัวอักษรใหญ่พิเศษไว้ได้
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-font-size', 'xxlarge');
  });

  test('6. กดปุ่ม Tab คีย์บอร์ดครั้งแรกต้องโฟกัสที่ลิงก์ "ข้ามไปยังเนื้อหาหลัก"', async ({ page }) => {
    await page.goto('/');
    await page.keyboard.press('Tab');

    const focusedClass = await page.evaluate(() => document.activeElement?.className || '');
    expect(focusedClass).toContain('skip-link');
  });
  test('7. มุมชมศิลป์ผ่าน axe-core (WCAG AAA) เป็น 0 ข้อผิดพลาด และทุกปุ่มไม่ต่ำกว่า 56x56 px', async ({ page }) => {
    await page.goto('/');
    await page.click('.bottom-nav__btn[data-view="art"]');
    await expect(page.locator('#art-tour-heading')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();
    expect(results.violations).toEqual([]);

    const smallButtons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .map((btn) => ({ text: (btn.textContent || '').trim(), rect: btn.getBoundingClientRect() }))
        .filter((item) => item.rect.width > 0 && (item.rect.width < 55.5 || item.rect.height < 55.5))
    );
    expect(smallButtons).toEqual([]);
  });

  test('8. มุมลับสมองผ่าน axe-core (WCAG AAA) เป็น 0 ข้อผิดพลาด และทุกปุ่มไม่ต่ำกว่า 56x56 px', async ({ page }) => {
    await page.goto('/');
    await page.click('.bottom-nav__btn[data-view="game"]');
    await expect(page.locator('#game-main-heading')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();
    expect(results.violations).toEqual([]);

    const smallButtons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .map((btn) => ({ text: (btn.textContent || '').trim(), rect: btn.getBoundingClientRect() }))
        .filter((item) => item.rect.width > 0 && (item.rect.width < 55.5 || item.rect.height < 55.5))
    );
    expect(smallButtons).toEqual([]);
  });
  test('9. มุมภูมิปัญญาโหมดกระดาษข่อยผ่าน axe-core (WCAG AAA) เป็น 0 ข้อผิดพลาด และทุกปุ่มไม่ต่ำกว่า 56x56 px', async ({ page }) => {
    await page.goto('/');
    await page.click('.bottom-nav__btn[data-view="wisdom"]');
    await expect(page.locator('#wisdom-main-heading')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();
    expect(results.violations).toEqual([]);

    const smallButtons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .map((btn) => ({ text: (btn.textContent || '').trim(), rect: btn.getBoundingClientRect() }))
        .filter((item) => item.rect.width > 0 && (item.rect.width < 55.5 || item.rect.height < 55.5))
    );
    expect(smallButtons).toEqual([]);
  });

  test('10. มุมภูมิปัญญาโหมดคอนทราสต์สูงพร้อมกล่องขออนุญาตไมโครโฟนผ่าน axe-core (WCAG AAA) เป็น 0 ข้อผิดพลาด', async ({ page }) => {
    await page.goto('/');
    await page.click('#btn-toggle-theme');
    await page.click('.bottom-nav__btn[data-view="wisdom"]');
    await page.click('#btn-wisdom-prepare-record');
    await expect(page.locator('#mic-consent-box')).toBeVisible();

    const results = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag2aaa'])
      .analyze();
    expect(results.violations).toEqual([]);

    const smallButtons = await page.evaluate(() =>
      Array.from(document.querySelectorAll('button'))
        .map((btn) => ({ text: (btn.textContent || '').trim(), rect: btn.getBoundingClientRect() }))
        .filter((item) => item.rect.width > 0 && (item.rect.width < 55.5 || item.rect.height < 55.5))
    );
    expect(smallButtons).toEqual([]);
  });
});
