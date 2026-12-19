/**
 * บริการสังเคราะห์เสียงดนตรีไทยเบาๆ ด้วย Pure Web Audio API
 * - ปลอดไฟล์เสียงภายนอกและปลอด Dependency ภายนอก 100%
 * - เริ่มทำงานเฉพาะเมื่อผู้ใช้กดปุ่มเท่านั้น (รองรับนโยบาย autoplay=())
 * - ใช้บันไดเสียงเพนทาโทนิกนุ่มนวลคล้ายระนาดและฆ้องวง เพื่อความผ่อนคลาย
 */
import { logDevError } from '../config.js';

// บันไดเสียง 5 เสียง (โด เร มี ซอล ลา) ฟังสบายแบบไทย
const PENTATONIC = Object.freeze({
  G4: 392.0,
  A4: 440.0,
  C5: 523.25,
  D5: 587.33,
  E5: 659.25,
  G5: 783.99,
  A5: 880.0,
  C6: 1046.5
});

// ทำนองช้าๆ ผ่อนคลายสำหรับมุมชมศิลป์
const AMBIENT_MELODY = Object.freeze([
  PENTATONIC.C5,
  PENTATONIC.E5,
  PENTATONIC.G5,
  PENTATONIC.E5,
  PENTATONIC.A5,
  PENTATONIC.G5,
  PENTATONIC.E5,
  PENTATONIC.D5,
  PENTATONIC.C5,
  PENTATONIC.D5,
  PENTATONIC.E5,
  PENTATONIC.G5,
  PENTATONIC.E5,
  PENTATONIC.D5,
  PENTATONIC.C5,
  PENTATONIC.A4
]);

let audioCtx = null;
let ambientTimerId = null;
let melodyIndex = 0;

/**
 * ตรวจสอบว่าเบราว์เซอร์รองรับ Web Audio API หรือไม่
 * @returns {boolean}
 */
export function isWebAudioSupported() {
  return (
    typeof window !== 'undefined' &&
    (typeof window.AudioContext === 'function' || typeof window.webkitAudioContext === 'function')
  );
}

/**
 * เปิดหรือปลุก AudioContext ภายในเหตุการณ์คลิกของผู้ใช้
 * @returns {AudioContext | null}
 */
function ensureAudioContext() {
  if (!isWebAudioSupported()) {
    return null;
  }
  try {
    if (!audioCtx) {
      const AudioCtor = window.AudioContext || window.webkitAudioContext;
      audioCtx = new AudioCtor();
    }
    if (audioCtx.state === 'suspended') {
      audioCtx.resume().catch((err) => logDevError('AudioContext resume failed', err));
    }
    return audioCtx;
  } catch (error) {
    logDevError('AudioContext creation failed', error);
    return null;
  }
}

/**
 * สังเคราะห์เสียงโน้ตไม้ระนาดนุ่มนวล 1 โน้ต
 * @param {number} frequency
 * @param {number} [delaySec]
 * @param {number} [durationSec]
 * @param {number} [peakGain]
 */
function scheduleRanatNote(frequency, delaySec = 0, durationSec = 0.75, peakGain = 0.12) {
  const ctx = ensureAudioContext();
  if (!ctx) {
    return;
  }

  try {
    const startTime = ctx.currentTime + delaySec;
    const endTime = startTime + durationSec;

    // เสียงหลัก (Sine นุ่มนวล)
    const oscMain = ctx.createOscillator();
    oscMain.type = 'sine';
    oscMain.frequency.setValueAtTime(frequency, startTime);

    // เสียงฮาร์มอนิกไม้เบาๆ (Triangle)
    const oscWood = ctx.createOscillator();
    oscWood.type = 'triangle';
    oscWood.frequency.setValueAtTime(frequency * 2, startTime);

    const gainMain = ctx.createGain();
    gainMain.gain.setValueAtTime(0.0001, startTime);
    gainMain.gain.linearRampToValueAtTime(peakGain, startTime + 0.015);
    gainMain.gain.exponentialRampToValueAtTime(0.0001, endTime);

    const gainWood = ctx.createGain();
    gainWood.gain.setValueAtTime(0.0001, startTime);
    gainWood.gain.linearRampToValueAtTime(peakGain * 0.25, startTime + 0.01);
    gainWood.gain.exponentialRampToValueAtTime(0.0001, startTime + durationSec * 0.45);

    oscMain.connect(gainMain);
    oscWood.connect(gainWood);
    gainMain.connect(ctx.destination);
    gainWood.connect(ctx.destination);

    oscMain.start(startTime);
    oscWood.start(startTime);
    oscMain.stop(endTime + 0.02);
    oscWood.stop(endTime + 0.02);
  } catch (error) {
    logDevError('Failed to schedule note', error);
  }
}

/**
 * เสียงระนาดไพเราะเมื่อตอบคำถามลับสมองถูกต้อง
 */
export function playGentleChime() {
  scheduleRanatNote(PENTATONIC.C5, 0.0, 0.55, 0.14);
  scheduleRanatNote(PENTATONIC.E5, 0.14, 0.55, 0.14);
  scheduleRanatNote(PENTATONIC.G5, 0.28, 0.65, 0.15);
  scheduleRanatNote(PENTATONIC.C6, 0.44, 0.9, 0.13);
}

/**
 * เสียงนุ่มนวลให้กำลังใจเมื่อลองตอบยังไม่ถูก (ไม่ใช้เสียงกริ่งแดงที่ทำให้ตกใจ)
 */
export function playSoftEncourageTone() {
  scheduleRanatNote(PENTATONIC.A4, 0.0, 0.5, 0.09);
  scheduleRanatNote(PENTATONIC.G4, 0.18, 0.65, 0.09);
}

/**
 * ตรวจสอบว่ากำลังเปิดเสียงบรรเลงเบาๆ อยู่หรือไม่
 * @returns {boolean}
 */
export function isAmbientPlaying() {
  return ambientTimerId !== null;
}

/**
 * หยุดเสียงระนาดบรรเลงเบาๆ ทันที
 */
export function stopAmbientThaiMelody() {
  if (ambientTimerId !== null) {
    window.clearInterval(ambientTimerId);
    ambientTimerId = null;
  }
}

/**
 * เริ่มเปิดเสียงระนาดบรรเลงช้าๆ คลายเหงา (เสียงเบาไม่กลบเสียงบรรยาย)
 * @returns {{ ok: boolean, message: string }}
 */
export function startAmbientThaiMelody() {
  if (!isWebAudioSupported()) {
    return { ok: false, message: 'อุปกรณ์นี้ยังไม่รองรับระบบเสียงดนตรีในเบราว์เซอร์ครับ' };
  }

  stopAmbientThaiMelody();
  const ctx = ensureAudioContext();
  if (!ctx) {
    return { ok: false, message: 'ไม่สามารถเปิดเสียงดนตรีได้ในขณะนี้ครับ' };
  }

  const playNextNote = () => {
    const freq = AMBIENT_MELODY[melodyIndex % AMBIENT_MELODY.length];
    melodyIndex = (melodyIndex + 1) % AMBIENT_MELODY.length;
    scheduleRanatNote(freq, 0, 1.05, 0.075);
  };

  playNextNote();
  ambientTimerId = window.setInterval(playNextNote, 1150);
  return { ok: true, message: 'กำลังบรรเลงเสียงระนาดเบาๆ คลายเหงาครับ' };
}
