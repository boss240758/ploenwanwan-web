/**
 * บริการจัดเก็บบันทึกเสียงภูมิปัญญาในเครื่องผู้ใช้ผ่าน IndexedDB เท่านั้น
 * มาตรการความปลอดภัย:
 * - ไม่มีการอัปโหลดหรือส่งไฟล์เสียงออกไปยังเซิร์ฟเวอร์ภายนอก
 * - ตรวจสอบ Schema, ชนิด Blob และขนาดไฟล์ทุกครั้งทั้งขาเขียนและขาอ่าน
 * - จำกัดจำนวนคลิปสูงสุดและขนาดสูงสุดต่อคลิป ป้องกันพื้นที่เต็ม (Client-Side DoS)
 * - แจ้งเตือน QuotaExceededError ด้วยภาษาไทยสุภาพ ไม่เปิดเผยรายละเอียดระบบ
 */
import { logDevError } from '../config.js';
import { sanitizePlainText } from '../security/validators.js';

const WISDOM_DB_NAME = 'ploenwanwan-wisdom-db';
const WISDOM_DB_VERSION = 1;
const WISDOM_STORE_NAME = 'voice-notes';

export const MAX_VOICE_NOTES = 20;
export const MAX_AUDIO_BLOB_BYTES = 8 * 1024 * 1024; // 8 MB ต่อคลิป
export const MAX_RECORDING_SECONDS = 180; // สูงสุด 3 นาทีต่อคลิป

const VALID_ID_REGEX = /^[a-zA-Z0-9_-]{4,64}$/;

/**
 * ตรวจสอบว่าเบราว์เซอร์รองรับ IndexedDB หรือไม่
 * @returns {boolean}
 */
export function isWisdomDbSupported() {
  return typeof window !== 'undefined' && typeof window.indexedDB !== 'undefined';
}

/**
 * ตรวจสอบและคัดกรองเรคคอร์ดเสียงจาก IndexedDB ตาม Schema
 * ข้ามข้อมูลที่เสียหายหรือถูกดัดแปลงอย่างปลอดภัยโดยไม่ทำให้แอปพัง
 * @param {unknown} raw
 * @returns {{ id: string, title: string, promptTopic: string, createdAt: number, durationSec: number, mimeType: string, audioBlob: Blob } | null}
 */
export function validateVoiceRecord(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return null;
  }

  const id = typeof raw.id === 'string' && VALID_ID_REGEX.test(raw.id) ? raw.id : null;
  if (!id) {
    return null;
  }

  const blob = raw.audioBlob;
  if (typeof Blob === 'undefined' || !(blob instanceof Blob)) {
    return null;
  }
  if (blob.size <= 0 || blob.size > MAX_AUDIO_BLOB_BYTES) {
    return null;
  }

  const rawMime = typeof raw.mimeType === 'string' ? raw.mimeType : blob.type || 'audio/webm';
  const safeMime =
    rawMime.startsWith('audio/') && rawMime.length <= 80 ? rawMime : 'audio/webm';

  if (blob.type && !blob.type.startsWith('audio/')) {
    return null;
  }

  const title = sanitizePlainText(raw.title, 60) || 'บันทึกเสียงภูมิปัญญา';
  const promptTopic = sanitizePlainText(raw.promptTopic, 100) || 'เล่าเรื่องตามใจฉัน';

  const rawTime = Number(raw.createdAt);
  const createdAt = Number.isFinite(rawTime) && rawTime > 0 ? rawTime : Date.now();

  const rawDur = Math.round(Number(raw.durationSec));
  const durationSec =
    Number.isFinite(rawDur) && rawDur >= 0 ? Math.min(rawDur, MAX_RECORDING_SECONDS) : 0;

  return {
    id,
    title,
    promptTopic,
    createdAt,
    durationSec,
    mimeType: safeMime,
    audioBlob: blob
  };
}

/**
 * เปิดฐานข้อมูล IndexedDB ในเครื่องผู้ใช้
 * @returns {Promise<IDBDatabase>}
 */
function openWisdomDb() {
  return new Promise((resolve, reject) => {
    if (!isWisdomDbSupported()) {
      reject(new Error('IndexedDB unavailable'));
      return;
    }

    const request = window.indexedDB.open(WISDOM_DB_NAME, WISDOM_DB_VERSION);

    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      if (!db.objectStoreNames.contains(WISDOM_STORE_NAME)) {
        db.createObjectStore(WISDOM_STORE_NAME, { keyPath: 'id' });
      }
    };

    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error || new Error('Failed to open IndexedDB'));
  });
}

/**
 * ตรวจสอบพื้นที่จัดเก็บคงเหลือในอุปกรณ์ (หากเบราว์เซอร์รองรับ)
 * @returns {Promise<{ sufficient: boolean }>}
 */
async function checkStorageQuota() {
  if (
    typeof navigator === 'undefined' ||
    !navigator.storage ||
    typeof navigator.storage.estimate !== 'function'
  ) {
    return { sufficient: true };
  }

  try {
    const estimate = await navigator.storage.estimate();
    if (typeof estimate.quota === 'number' && typeof estimate.usage === 'number') {
      const remaining = estimate.quota - estimate.usage;
      return { sufficient: remaining > MAX_AUDIO_BLOB_BYTES * 2 };
    }
  } catch (error) {
    logDevError('Storage estimate check failed', error);
  }
  return { sufficient: true };
}

/**
 * สร้างรหัสประจำบันทึกเสียงที่ปลอดภัย
 * @returns {string}
 */
export function generateVoiceNoteId() {
  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    const bytes = new Uint8Array(8);
    crypto.getRandomValues(bytes);
    const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
    return `note-${Date.now()}-${hex}`;
  }
  return `note-${Date.now()}-${Math.floor(Math.random() * 1000000)}`;
}

/**
 * ดึงรายการบันทึกเสียงทั้งหมดจากเครื่อง พร้อมคัดกรองตาม Schema และเรียงใหม่สุดขึ้นก่อน
 * @returns {Promise<{ ok: boolean, items: Array<object>, skippedCorrupt: number, message?: string }>}
 */
export async function listVoiceNotes() {
  if (!isWisdomDbSupported()) {
    return {
      ok: false,
      items: [],
      skippedCorrupt: 0,
      message: 'เบราว์เซอร์นี้ยังไม่รองรับการจัดเก็บเสียงในเครื่องครับ'
    };
  }

  let db = null;
  try {
    db = await openWisdomDb();
    const rawItems = await new Promise((resolve, reject) => {
      const tx = db.transaction(WISDOM_STORE_NAME, 'readonly');
      const store = tx.objectStore(WISDOM_STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => resolve(Array.isArray(req.result) ? req.result : []);
      req.onerror = () => reject(req.error || new Error('Read failed'));
    });

    const validItems = [];
    let skippedCorrupt = 0;

    for (const raw of rawItems) {
      const validated = validateVoiceRecord(raw);
      if (validated) {
        validItems.push(validated);
      } else {
        skippedCorrupt += 1;
      }
    }

    validItems.sort((a, b) => b.createdAt - a.createdAt);
    return { ok: true, items: validItems, skippedCorrupt };
  } catch (error) {
    logDevError('Failed to list voice notes', error);
    return {
      ok: false,
      items: [],
      skippedCorrupt: 0,
      message: 'ไม่สามารถเปิดคลังเสียงในเครื่องได้ในขณะนี้ครับ'
    };
  } finally {
    if (db) {
      db.close();
    }
  }
}

/**
 * บันทึกคลิปเสียงใหม่ลง IndexedDB ในเครื่องผู้ใช้
 * @param {{ title: string, promptTopic: string, durationSec: number, audioBlob: Blob, mimeType?: string }} input
 * @returns {Promise<{ ok: boolean, record?: object, message: string }>}
 */
export async function saveVoiceNote(input) {
  if (!isWisdomDbSupported()) {
    return { ok: false, message: 'อุปกรณ์นี้ไม่รองรับการเก็บไฟล์เสียงในเบราว์เซอร์ครับ' };
  }

  const existing = await listVoiceNotes();
  if (existing.ok && existing.items.length >= MAX_VOICE_NOTES) {
    return {
      ok: false,
      message: `เก็บเสียงครบสูงสุด ${MAX_VOICE_NOTES} รายการแล้วครับ กรุณาลบเสียงเก่าบางรายการก่อนบันทึกเพิ่มนะครับ`
    };
  }

  const quota = await checkStorageQuota();
  if (!quota.sufficient) {
    return {
      ok: false,
      message: 'พื้นที่เก็บข้อมูลในเครื่องเหลือน้อยครับ กรุณาลบเสียงเก่าบางรายการก่อนบันทึกใหม่นะครับ'
    };
  }

  const candidate = validateVoiceRecord({
    id: generateVoiceNoteId(),
    title: input?.title,
    promptTopic: input?.promptTopic,
    createdAt: Date.now(),
    durationSec: input?.durationSec,
    mimeType: input?.mimeType || input?.audioBlob?.type || 'audio/webm',
    audioBlob: input?.audioBlob
  });

  if (!candidate) {
    return {
      ok: false,
      message: 'ไฟล์เสียงที่บันทึกไม่สมบูรณ์หรือมีขนาดใหญ่เกินกำหนดครับ กรุณาลองอัดใหม่อีกครั้งนะครับ'
    };
  }

  let db = null;
  try {
    db = await openWisdomDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(WISDOM_STORE_NAME, 'readwrite');
      const store = tx.objectStore(WISDOM_STORE_NAME);
      store.put(candidate);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Write failed'));
      tx.onabort = () => reject(tx.error || new Error('Write aborted'));
    });

    return {
      ok: true,
      record: candidate,
      message: 'บันทึกเสียงภูมิปัญญาเก็บไว้ในเครื่องของท่านเรียบร้อยแล้วครับ'
    };
  } catch (error) {
    logDevError('Failed to save voice note', error);
    const isQuotaError = error && (error.name === 'QuotaExceededError' || error.code === 22);
    return {
      ok: false,
      message: isQuotaError
        ? 'พื้นที่เก็บข้อมูลในเครื่องเกือบเต็มแล้วครับ กรุณาลบบันทึกเสียงเก่าบางรายการก่อนบันทึกใหม่นะครับ'
        : 'ไม่สามารถบันทึกเสียงเก็บลงเครื่องได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะครับ'
    };
  } finally {
    if (db) {
      db.close();
    }
  }
}

/**
 * ลบบันทึกเสียงออกจากเครื่องผู้ใช้ตามรหัสที่ตรวจสอบแล้ว
 * @param {string} id
 * @returns {Promise<{ ok: boolean, message: string }>}
 */
export async function deleteVoiceNote(id) {
  if (!isWisdomDbSupported() || typeof id !== 'string' || !VALID_ID_REGEX.test(id)) {
    return { ok: false, message: 'ไม่พบรายการเสียงที่ต้องการลบครับ' };
  }

  let db = null;
  try {
    db = await openWisdomDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(WISDOM_STORE_NAME, 'readwrite');
      const store = tx.objectStore(WISDOM_STORE_NAME);
      store.delete(id);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error || new Error('Delete failed'));
    });

    return { ok: true, message: 'ลบไฟล์เสียงออกจากเครื่องเรียบร้อยแล้วครับ' };
  } catch (error) {
    logDevError('Failed to delete voice note', error);
    return { ok: false, message: 'ไม่สามารถลบเสียงได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะครับ' };
  } finally {
    if (db) {
      db.close();
    }
  }
}
