# แบบจำลองภัยคุกคาม (STRIDE Threat Model) — แอปพลิเคชัน "เพลินวันวาน" (v1.0.0)

* **โดเมนทางการ:** `https://ploenwanwan.pages.dev`
* **สถาปัตยกรรม:** Static Web App 100% (Zero-Backend, Zero-PII, Zero-External Runtime Dependencies)
* **ครอบคลุม:** Milestone 1 (หน้าแรก, การ์ดสวัสดี, ตรวจเว็บจริง), Milestone 2 (ชมศิลป์ + Web Audio, ลับสมอง), Milestone 3 (ภูมิปัญญา — MediaRecorder + IndexedDB)

## ตารางวิเคราะห์ภัยคุกคามตามหลัก STRIDE

| หมวด STRIDE | สถานการณ์การโจมตี (Threat Scenario) | มาตรการป้องกันที่ติดตั้งจริง (Implemented Controls) | การพิสูจน์ในชุดทดสอบ / CI |
| :--- | :--- | :--- | :--- |
| **S - Spoofing** | มิจฉาชีพปลอมหน้าตาแอปขึ้นโดเมนปลอมเพื่อหลอกขอเบอร์โทร รหัส OTP หรือให้โอนเงินจากผู้สูงอายุ | 1. ไม่มีระบบล็อกอินและไม่ขอ PII/OTP/การเงินในทุกหน้า<br>2. หน้า **"ตรวจเว็บจริง"** แสดง `window.location.hostname` เทียบ `ploenwanwan.pages.dev`<br>3. เปิด `HSTS preload` ใน `public/_headers` | `tests/security.spec.js` (ข้อ 1, 7) |
| **T - Tampering** | โจมตี DOM XSS ผ่านช่องข้อความการ์ดสวัสดี, ชื่อบันทึกเสียง, URL Parameter, หรือดัดแปลงข้อมูลใน `localStorage` / `IndexedDB` | 1. บังคับใช้ Pure DOM API (`createElement` / `textContent`) ล้วน 100%<br>2. Strict CSP (`script-src 'self'`) + `Trusted Types`<br>3. ล้าง Query/Hash อัตโนมัติ และตรวจ Schema ทุกครั้งก่อนอ่าน `localStorage` / `IndexedDB` | `tests/security.spec.js` (ข้อ 2–6, 9) + `Semgrep` |
| **R - Repudiation** | ผู้สูงอายุหรือลูกหลานกังวลว่าแอปแอบเปิดไมโครโฟนหรือส่งเสียงบันทึกออกไปยังบุคคลภายนอก | 1. ไม่เรียก `getUserMedia` จนกว่าผู้ใช้กดยืนยันกล่องคำอธิบายภาษาไทย<br>2. แสดงตัวจับเวลาและสถานะกำลังอัดชัดเจน<br>3. เรียก `track.stop()` ทันทีเมื่อหยุด เปลี่ยนหน้า หรือปิดแท็บ | `tests/security.spec.js` (ข้อ 9) |
| **I - Information Disclosure** | ไฟล์เสียงเล่าเรื่องหรือการใช้งานรั่วไหลออกไปเซิร์ฟเวอร์ภายนอกผ่าน Third-Party Script หรือ Referrer | 1. 0 External Runtime Dependencies และฟอนต์ Sarabun โฮสต์เอง 100%<br>2. `connect-src 'self'` บล็อกการส่งออกระดับเบราว์เซอร์<br>3. `Referrer-Policy: no-referrer` และห้าม Service Worker แคชข้อมูลผู้ใช้ | `tests/security.spec.js` (ข้อ 1, 7–9) + `Semgrep` |
| **D - Denial of Service** | อัดเสียงยาวเกินไปหรือเก็บคลิปจำนวนมากจนพื้นที่ `IndexedDB` เต็มทำให้แอปค้าง หรือติดแคชรุ่นเก่า | 1. จำกัดความยาวสูงสุด 180 วินาที/คลิป, สูงสุด 20 คลิป, ขนาดสูงสุด 8 MB/คลิป<br>2. ตรวจ `navigator.storage.estimate()` และจับ `QuotaExceededError` อย่างสุภาพ<br>3. Service Worker ใช้ Cache Versioning (`v3`) ลบแคชเก่าอัตโนมัติ | Code Review `wisdom-db.js`, `recorder.js`, `sw.js` |
| **E - Elevation of Privilege** | ฝังแอปใน `<iframe>` ของเว็บมิจฉาชีพ (Clickjacking) เพื่อหลอกให้กดอนุญาตไมโครโฟน | 1. `frame-ancestors 'none'` + `X-Frame-Options: DENY`<br>2. `Cross-Origin-Opener-Policy: same-origin` + `CORP: same-origin`<br>3. `Permissions-Policy` ปิดเซ็นเซอร์และ API อื่นทั้งหมด เว้น `microphone=(self)` | `tests/security.spec.js` (ข้อ 1) |

## ความเสี่ยงที่เหลืออยู่ (Residual Risks — รายงานตามข้อเท็จจริง)

1. **ความเสี่ยงระดับอุปกรณ์ผู้ใช้งาน (Client Device Risk):** ไฟล์เสียงและการตั้งค่าเก็บอยู่ในเครื่องผู้ใช้ หากเครื่องติดมัลแวร์ ถูกขโมยโดยไม่ล็อกหน้าจอ หรือติดตั้งส่วนขยายเบราว์เซอร์อันตราย เว็บแอปไม่สามารถป้องกันระดับระบบปฏิบัติการได้
2. **โดเมนปลอมภายนอก (Lookalike Domains):** แอปจริงไม่สามารถยับยั้งลิงก์ปลอมจาก SMS/LINE ได้โดยตรง แนะนำให้ลูกหลานช่วยบันทึกแอปเป็น PWA บนหน้าจอโฮมและสอนวิธีเช็กปุ่ม **"ตรวจเว็บจริง"**
3. **ข้อจำกัด HSTS Preload บนซับโดเมนสาธารณะ (`*.pages.dev`):** แม้ตั้ง Header `max-age=63072000; includeSubDomains; preload` ครบถ้วน แต่การยื่นชื่อเข้า Preload List ของเบราว์เซอร์อาจต้องใช้โดเมนส่วนตัวในอนาคต
4. **ความแตกต่างของเบราว์เซอร์ต่อ Trusted Types:** รองรับเต็มรูปแบบบน Chromium (Chrome/Edge/Android) ส่วน Safari/iOS ยังอยู่ระหว่างขยายการรองรับ จึงคงวินัย Pure DOM API และ Semgrep CI เป็นปราการหลักร่วมกัน
