/**
 * หน้า "เกี่ยวกับและตรวจสอบเว็บจริง"
 * ช่วยให้ผู้สูงอายุและลูกหลานตรวจสอบชื่อโดเมนที่กำลังเปิดอยู่ ป้องกันเว็บปลอม/มิจฉาชีพ
 */
import { APP_CONFIG } from '../config.js';
import { createEl } from '../security/dom.js';
import { verifyCurrentHostname } from '../security/validators.js';

/**
 * สร้างหน้าตรวจสอบเว็บจริงและคำมั่นความปลอดภัย
 * @param {{ onResetPrefs: () => void, onGoHome: () => void }} context
 * @returns {HTMLElement}
 */
export function createVerifyView(context) {
  const currentHost = typeof window !== 'undefined' && window.location ? window.location.hostname : '';
  const status = verifyCurrentHostname(currentHost);

  let statusClass = 'verify-box verify-box--unverified';
  let statusHeading = 'คำเตือน: เว็บนี้ไม่ใช่โดเมนทางการของ เพลินวันวาน';
  let statusDetail =
    'กรุณาอย่ากรอกข้อมูลส่วนตัว รหัสผ่าน หรือโอนเงินเด็ดขาด และขอให้ลูกหลานช่วยตรวจสอบลิงก์ก่อนใช้งานครับ';

  if (status === 'official') {
    statusClass = 'verify-box verify-box--official';
    statusHeading = 'ยืนยันแล้ว: ท่านกำลังใช้งานเว็บทางการของ เพลินวันวาน';
    statusDetail = 'ชื่อโดเมนตรงกับเว็บทางการทุกตัวอักษร ปลอดภัยสำหรับการอ่านเกร็ดศิลป์และสร้างการ์ดครับ';
  } else if (status === 'dev') {
    statusClass = 'verify-box verify-box--dev';
    statusHeading = 'โหมดทดสอบบนเครื่องนักพัฒนา (Localhost)';
    statusDetail =
      'ขณะนี้กำลังเปิดใช้งานเพื่อทดสอบในเครื่องของท่าน เมื่อนำไปเผยแพร่ออนไลน์จริง โดเมนทางการคือ ploenwanwan.pages.dev ครับ';
  }

  const safetyPledges = [
    'ไม่มีระบบสมัครสมาชิก ไม่ต้องล็อกอิน และไม่มีเซิร์ฟเวอร์เก็บข้อมูลส่วนตัวของท่าน',
    'ไม่ขอและไม่เก็บ ชื่อ-นามสกุล เลขบัตรประชาชน เบอร์โทรศัพท์ รหัสผ่าน OTP หรือข้อมูลการเงินโดยเด็ดขาด หากพบหน้าเว็บใดที่หน้าตาคล้ายกันแล้วขอข้อมูลเหล่านี้ ให้ปิดทันทีเพราะเป็นเว็บปลอมของมิจฉาชีพ',
    'ไม่ใช้สคริปต์ติดตามตัว โฆษณา หรือตัววิเคราะห์ข้อมูลจากภายนอก ทรัพยากรทั้งหมดโฮสต์เอง 100%',
    'การตั้งค่าขนาดตัวอักษร โหมดสี และความเร็วเสียงถูกเก็บไว้เฉพาะในเครื่องของท่านเท่านั้น',
    'ระบบขอใช้ไมโครโฟนในมุมภูมิปัญญา จะขอสิทธิ์เฉพาะเมื่อท่านกดปุ่มอัดเสียงด้วยตนเองเท่านั้น และไม่ส่งไฟล์เสียงออกนอกเครื่อง'
  ];

  const btnResetPrefs = createEl('button', {
    id: 'btn-reset-prefs',
    className: 'btn btn-outline',
    text: 'คืนค่าขนาดอักษรและสีหน้าจอเป็นค่าเริ่มต้น',
    attrs: { type: 'button' }
  });

  btnResetPrefs.addEventListener('click', () => {
    context.onResetPrefs();
  });

  const btnBackHome = createEl('button', {
    className: 'btn btn-primary',
    text: 'กลับไปหน้าแรก',
    attrs: { type: 'button' }
  });

  btnBackHome.addEventListener('click', () => {
    context.onGoHome();
  });

  return createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'verify-page-heading' }
    },
    [
      createEl('span', { className: 'badge', text: 'มุมลูกหลานช่วยตรวจสอบความปลอดภัย' }),
      createEl('h2', {
        id: 'verify-page-heading',
        className: 'section-title',
        text: 'เกี่ยวกับแอป เพลินวันวาน และตรวจเว็บจริง'
      }),
      createEl('div', { className: statusClass, id: 'domain-verify-status' }, [
        createEl('h3', { className: 'section-title', text: statusHeading }),
        createEl('p', { className: 'body-text', text: statusDetail }),
        createEl('p', { className: 'sub-title', text: 'ที่อยู่เว็บที่กำลังเปิดอยู่ในขณะนี้:' }),
        createEl('p', {
          id: 'current-hostname-display',
          className: 'domain-display',
          text: currentHost || '(ไม่พบชื่อโดเมน)'
        }),
        createEl('p', { className: 'sub-title', text: 'ที่อยู่เว็บทางการที่ถูกต้อง:' }),
        createEl('p', {
          id: 'official-hostname-display',
          className: 'domain-display',
          text: APP_CONFIG.OFFICIAL_HOSTNAME
        })
      ]),
      createEl('h3', {
        className: 'section-title',
        text: 'คำมั่นความปลอดภัยสำหรับผู้สูงอายุและครอบครัว'
      }),
      createEl(
        'ul',
        { className: 'safety-list' },
        safetyPledges.map((pledge) => createEl('li', { className: 'body-text', text: pledge }))
      ),
      createEl('p', {
        className: 'muted-text',
        text: `รุ่นซอฟต์แวร์: ${APP_CONFIG.APP_NAME} (${APP_CONFIG.APP_VERSION})`
      }),
      createEl('div', { className: 'btn-group' }, [btnBackHome, btnResetPrefs])
    ]
  );
}
