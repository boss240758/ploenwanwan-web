/**
 * บริการอ่านออกเสียงภาษาไทย (Web Speech API ภายในเครื่องผู้ใช้)
 * - ปรับปรุง Milestone 2: เกลาข้อความภาษาไทยก่อนอ่านเพื่อลดการหยุดเว้นคำถี่เกินไป
 * - รองรับเหตุการณ์ voiceschanged เพื่อเลือกเสียงภาษาไทยที่เป็นธรรมชาติที่สุดในอุปกรณ์
 * - ไม่ส่งข้อความออกไปยังเซิร์ฟเวอร์ภายนอก
 */
import { logDevError } from '../config.js';
import { ALLOWED_SPEECH_RATES, sanitizePlainText } from '../security/validators.js';

const MAX_SPEECH_LENGTH = 1500;
let activeUtterance = null;
let cachedVoices = [];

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
 * โหลดและเก็บรายการเสียงพูดในเครื่องเมื่อเบราว์เซอร์พร้อม
 */
function refreshVoices() {
  if (!isSpeechSupported()) {
    return;
  }
  try {
    const list = window.speechSynthesis.getVoices();
    if (Array.isArray(list) && list.length > 0) {
      cachedVoices = list;
    }
  } catch (error) {
    logDevError('Unable to refresh speech voices', error);
  }
}

if (isSpeechSupported() && typeof window.speechSynthesis.addEventListener === 'function') {
  refreshVoices();
  window.speechSynthesis.addEventListener('voiceschanged', refreshVoices);
}

/**
 * ให้คะแนนเสียงภาษาไทยเพื่อเลือกเสียงที่อ่านต่อเนื่องและเป็นธรรมชาติที่สุด
 * @param {SpeechSynthesisVoice} voice
 * @returns {number}
 */
function scoreThaiVoice(voice) {
  if (!voice || !voice.lang) {
    return -1;
  }
  const lang = voice.lang.toLowerCase();
  if (!lang.startsWith('th')) {
    return -1;
  }

  let score = lang === 'th-th' ? 20 : 10;
  const name = (voice.name || '').toLowerCase();

  if (name.includes('natural') || name.includes('neural')) {
    score += 30;
  }
  if (name.includes('premwadee') || name.includes('niwat') || name.includes('kanya')) {
    score += 20;
  }
  if (name.includes('google')) {
    score += 15;
  }
  if (voice.localService) {
    score += 5;
  }

  return score;
}

/**
 * เลือกเสียงพูดภาษาไทยที่ดีที่สุดที่มีอยู่ในอุปกรณ์ผู้ใช้
 * @returns {SpeechSynthesisVoice | null}
 */
function pickThaiVoice() {
  if (!isSpeechSupported()) {
    return null;
  }

  refreshVoices();
  if (cachedVoices.length === 0) {
    return null;
  }

  let bestVoice = null;
  let bestScore = -1;

  for (const voice of cachedVoices) {
    const score = scoreThaiVoice(voice);
    if (score > bestScore) {
      bestScore = score;
      bestVoice = voice;
    }
  }

  return bestVoice;
}

/**
 * เกลาข้อความภาษาไทยก่อนส่งเข้าเสียงอ่านเพื่อให้อ่านลื่นไหลต่อเนื่อง ไม่สะดุดหรือเว้นคำถี่เกินไป
 * @param {string} rawText
 * @returns {string}
 */
export function prepareSpeechText(rawText) {
  const cleaned = sanitizePlainText(rawText, MAX_SPEECH_LENGTH);
  if (!cleaned) {
    return '';
  }

  return cleaned
    .replace(/พ\.ศ\./g, 'พุทธศักราช ')
    .replace(/ค\.ศ\./g, 'คริสต์ศักราช ')
    .replace(/ฯลฯ/g, 'และอื่นๆ')
    .replace(/["'“”‘’()\[\]]/g, '')
    .replace(/[•—–|:;]/g, ' ')
    .replace(/\s+ครับ/g, 'ครับ')
    .replace(/\s+ค่ะ/g, 'ค่ะ')
    .replace(/\s+นะครับ/g, 'นะครับ')
    .replace(/\s{2,}/g, ' ')
    .trim();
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
 * สั่งอ่านข้อความภาษาไทยออกเสียงอย่างต่อเนื่อง
 * @param {string} rawText
 * @param {{ rate?: number, onStart?: () => void, onEnd?: () => void, onError?: (thaiMessage: string) => void }} [options]
 * @returns {{ ok: boolean, message: string }}
 */
export function speakThai(rawText, options = {}) {
  const { rate = 0.88, onStart, onEnd, onError } = options;

  if (!isSpeechSupported()) {
    const msg = 'อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับระบบอ่านออกเสียงครับ';
    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }

  const speechText = prepareSpeechText(rawText);
  if (!speechText) {
    const msg = 'ยังไม่มีข้อความสำหรับอ่านให้ฟังครับ';
    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }

  const safeRate = ALLOWED_SPEECH_RATES.includes(Number(rate)) ? Number(rate) : 0.88;

  try {
    stopSpeaking();

    const utterance = new window.SpeechSynthesisUtterance(speechText);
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
