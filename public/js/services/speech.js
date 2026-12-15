/**
 * บริการอ่านออกเสียงภาษาไทย (Web Speech API ภายในเครื่องผู้ใช้)
 * - ไม่ส่งข้อความออกไปยังเซิร์ฟเวอร์ภายนอก
 * - รองรับการปรับความเร็วเสียงช้าสบายๆ (0.75x) และปกติ (1.0x)
 * - แสดงข้อความแจ้งเตือนภาษาไทยสุภาพ ไม่เปิดเผยรายละเอียด Error ภายใน
 */
import { logDevError } from '../config.js';
import { ALLOWED_SPEECH_RATES, sanitizePlainText } from '../security/validators.js';

const MAX_SPEECH_LENGTH = 1500;
let activeUtterance = null;

/**
 * ตรวจสอบว่าเบราว์เซอร์รองรับการอ่านออกเสียงหรือไม่
 * @returns {boolean}
 */
export function isSpeechSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof window.speechSynthesis !== 'undefined' &&
    typeof window.SpeechSynthesisUtterance === 'function'
  );
}

/**
 * เลือกเสียงพูดภาษาไทยที่ดีที่สุดที่มีอยู่ในอุปกรณ์ผู้ใช้
 * @returns {SpeechSynthesisVoice | null}
 */
function pickThaiVoice() {
  if (!isSpeechSupported()) {
    return null;
  }

  try {
    const voices = window.speechSynthesis.getVoices();
    if (!Array.isArray(voices) || voices.length === 0) {
      return null;
    }

    const exactThai = voices.find((v) => v.lang && v.lang.toLowerCase() === 'th-th');
    if (exactThai) {
      return exactThai;
    }

    const anyThai = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith('th'));
    return anyThai || null;
  } catch (error) {
    logDevError('Unable to enumerate speech voices', error);
    return null;
  }
}

/**
 * หยุดการอ่านออกเสียงที่กำลังทำงานอยู่ทันที
 */
export function stopSpeaking() {
  activeUtterance = null;
  if (!isSpeechSupported()) {
    return;
  }
  try {
    window.speechSynthesis.cancel();
  } catch (error) {
    logDevError('Failed to cancel speechSynthesis', error);
  }
}

/**
 * สั่งอ่านข้อความภาษาไทยออกเสียง
 * @param {string} rawText
 * @param {{ rate?: number, onStart?: () => void, onEnd?: () => void, onError?: (thaiMessage: string) => void }} [options]
 * @returns {{ ok: boolean, message: string }}
 */
export function speakThai(rawText, options = {}) {
  const { rate = 0.75, onStart, onEnd, onError } = options;

  if (!isSpeechSupported()) {
    const msg = 'อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับระบบอ่านออกเสียงครับ';
    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }

  const cleanText = sanitizePlainText(rawText, MAX_SPEECH_LENGTH);
  if (!cleanText) {
    const msg = 'ยังไม่มีข้อความสำหรับอ่านให้ฟังครับ';
    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }

  const safeRate = ALLOWED_SPEECH_RATES.includes(Number(rate)) ? Number(rate) : 0.75;

  try {
    stopSpeaking();

    const utterance = new window.SpeechSynthesisUtterance(cleanText);
    utterance.lang = 'th-TH';
    utterance.rate = safeRate;
    utterance.pitch = 1.0;

    const thaiVoice = pickThaiVoice();
    if (thaiVoice) {
      utterance.voice = thaiVoice;
    }

    utterance.onstart = () => {
      if (typeof onStart === 'function') {
        onStart();
      }
    };

    utterance.onend = () => {
      activeUtterance = null;
      if (typeof onEnd === 'function') {
        onEnd();
      }
    };

    utterance.onerror = (event) => {
      activeUtterance = null;
      // กรณีผู้ใช้กดหยุดเอง ('canceled' หรือ 'interrupted') ไม่ถือเป็นความผิดพลาด
      if (event && (event.error === 'canceled' || event.error === 'interrupted')) {
        if (typeof onEnd === 'function') {
          onEnd();
        }
        return;
      }
      logDevError('Speech synthesis error', event);
      if (typeof onError === 'function') {
        onError('ไม่สามารถอ่านออกเสียงได้ในขณะนี้ กรุณาลองกดใหม่อีกครั้งนะครับ');
      }
    };

    activeUtterance = utterance;
    window.speechSynthesis.speak(utterance);
    return { ok: true, message: 'กำลังอ่านให้ฟังครับ' };
  } catch (error) {
    activeUtterance = null;
    logDevError('Unexpected speech error', error);
    const msg = 'ไม่สามารถเปิดเสียงอ่านได้ในขณะนี้ครับ';
    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }
}

/**
 * ตรวจสอบว่ากำลังมีเสียงอ่านทำงานอยู่หรือไม่
 * @returns {boolean}
 */
export function isCurrentlySpeaking() {
  if (!isSpeechSupported()) {
    return false;
  }
  return Boolean(window.speechSynthesis.speaking || activeUtterance);
}
