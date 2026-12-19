/**
 * บริการอัดเสียงผ่านไมโครโฟนด้วย MediaRecorder API (Security-First Microphone Ethics)
 * มาตรการบังคับ:
 * 1. ไม่ขอสิทธิ์ getUserMedia จนกว่าผู้ใช้จะกดปุ่มยืนยันเริ่มอัดเสียงด้วยตนเอง
 * 2. จำกัดความยาวสูงสุด 3 นาที (180 วินาที) ต่อคลิปโดยอัตโนมัติ
 * 3. ปิด MediaStreamTrack (track.stop()) ทันทีเมื่อหยุดอัด ยกเลิก หรือเปลี่ยนหน้า เพื่อปิดไฟไมโครโฟนทันที
 */
import { logDevError } from '../config.js';
import { MAX_RECORDING_SECONDS } from './wisdom-db.js';

let activeStream = null;
let activeRecorder = null;
let activeTimerId = null;
let recordedChunks = [];
let startTimestamp = 0;
let discardOnStop = false;

/**
 * ตรวจสอบว่าเบราว์เซอร์รองรับการอัดเสียงผ่านไมโครโฟนหรือไม่
 * @returns {boolean}
 */
export function isRecordingSupported() {
  return (
    typeof window !== 'undefined' &&
    typeof navigator !== 'undefined' &&
    Boolean(navigator.mediaDevices) &&
    typeof navigator.mediaDevices.getUserMedia === 'function' &&
    typeof window.MediaRecorder === 'function'
  );
}

/**
 * เลือกรูปแบบไฟล์เสียงที่เบราว์เซอร์รองรับอย่างปลอดภัย
 * @returns {string}
 */
function pickSupportedAudioMime() {
  if (typeof window === 'undefined' || typeof window.MediaRecorder !== 'function') {
    return '';
  }
  if (typeof window.MediaRecorder.isTypeSupported !== 'function') {
    return '';
  }

  const candidates = [
    'audio/webm;codecs=opus',
    'audio/webm',
    'audio/mp4',
    'audio/ogg;codecs=opus'
  ];

  for (const mime of candidates) {
    if (window.MediaRecorder.isTypeSupported(mime)) {
      return mime;
    }
  }
  return '';
}

/**
 * ปิดทุก Track ของไมโครโฟนและตัวจับเวลาทันที
 */
function releaseMicrophoneStream() {
  if (activeTimerId !== null) {
    window.clearInterval(activeTimerId);
    activeTimerId = null;
  }

  if (activeStream) {
    try {
      const tracks = activeStream.getTracks();
      for (const track of tracks) {
        track.stop();
      }
    } catch (error) {
      logDevError('Failed to stop microphone tracks', error);
    }
    activeStream = null;
  }
}

/**
 * ตรวจสอบว่ากำลังอัดเสียงอยู่หรือไม่
 * @returns {boolean}
 */
export function isCurrentlyRecording() {
  return Boolean(activeRecorder && activeRecorder.state === 'recording');
}

/**
 * เริ่มขอสิทธิ์ไมโครโฟนและอัดเสียง (ต้องเรียกจากการกดปุ่มยืนยันของผู้ใช้เท่านั้น)
 * @param {{
 *   onTick?: (elapsedSec: number, maxSec: number) => void,
 *   onComplete?: (result: { blob: Blob, mimeType: string, durationSec: number, hitMaxLimit: boolean }) => void,
 *   onError?: (thaiMessage: string) => void
 * }} callbacks
 * @returns {Promise<{ ok: boolean, message: string }>}
 */
export async function startVoiceRecording(callbacks = {}) {
  const { onTick, onComplete, onError } = callbacks;

  if (!isRecordingSupported()) {
    const msg = 'อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับการอัดเสียงผ่านไมโครโฟนครับ';
    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }

  cancelVoiceRecording();

  try {
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: {
        echoCancellation: true,
        noiseSuppression: true
      }
    });

    activeStream = stream;
    recordedChunks = [];
    discardOnStop = false;
    startTimestamp = Date.now();

    const chosenMime = pickSupportedAudioMime();
    const options = chosenMime ? { mimeType: chosenMime } : undefined;
    const recorder = options ? new window.MediaRecorder(stream, options) : new window.MediaRecorder(stream);
    activeRecorder = recorder;

    let hitMaxLimit = false;

    recorder.ondataavailable = (event) => {
      if (event && event.data && event.data.size > 0) {
        recordedChunks.push(event.data);
      }
    };

    recorder.onerror = (event) => {
      logDevError('MediaRecorder runtime error', event);
      discardOnStop = true;
      releaseMicrophoneStream();
      activeRecorder = null;
      if (typeof onError === 'function') {
        onError('เกิดขัดข้องระหว่างอัดเสียง กรุณาลองกดอัดใหม่อีกครั้งนะครับ');
      }
    };

    recorder.onstop = () => {
      const finalMime = recorder.mimeType || chosenMime || 'audio/webm';
      const elapsedSec = Math.max(
        1,
        Math.min(MAX_RECORDING_SECONDS, Math.round((Date.now() - startTimestamp) / 1000))
      );
      const chunksCopy = recordedChunks.slice();
      const shouldDiscard = discardOnStop;

      recordedChunks = [];
      activeRecorder = null;
      releaseMicrophoneStream();

      if (shouldDiscard) {
        return;
      }

      const blob = new Blob(chunksCopy, { type: finalMime });
      if (blob.size <= 0) {
        if (typeof onError === 'function') {
          onError('ยังไม่ได้ยินเสียงที่บันทึกครับ กรุณาลองพูดใกล้ไมโครโฟนอีกนิดนะครับ');
        }
        return;
      }

      if (typeof onComplete === 'function') {
        onComplete({
          blob,
          mimeType: finalMime,
          durationSec: elapsedSec,
          hitMaxLimit
        });
      }
    };

    recorder.start(500);

    if (typeof onTick === 'function') {
      onTick(0, MAX_RECORDING_SECONDS);
    }

    activeTimerId = window.setInterval(() => {
      const elapsedSec = Math.floor((Date.now() - startTimestamp) / 1000);
      if (typeof onTick === 'function') {
        onTick(Math.min(elapsedSec, MAX_RECORDING_SECONDS), MAX_RECORDING_SECONDS);
      }
      if (elapsedSec >= MAX_RECORDING_SECONDS) {
        hitMaxLimit = true;
        stopVoiceRecording();
      }
    }, 500);

    return { ok: true, message: 'กำลังอัดเสียงครับ พูดเล่าเรื่องได้สบายๆ เลย' };
  } catch (error) {
    releaseMicrophoneStream();
    activeRecorder = null;
    logDevError('getUserMedia or MediaRecorder start failed', error);

    let msg = 'ไม่สามารถเปิดไมโครโฟนได้ในขณะนี้ กรุณาตรวจสอบสิทธิ์ของเบราว์เซอร์ครับ';
    if (error && (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError')) {
      msg =
        'ยังไม่ได้รับอนุญาตให้ใช้ไมโครโฟนครับ หากต้องการอัดเสียง กรุณากดอนุญาตไมโครโฟนที่แถบด้านบนของเบราว์เซอร์แล้วลองใหม่อีกครั้งนะครับ';
    } else if (error && (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError')) {
      msg = 'ไม่พบไมโครโฟนในอุปกรณ์นี้ครับ กรุณาตรวจสอบไมโครโฟนหรือหูฟังของท่านแล้วลองใหม่อีกครั้งนะครับ';
    }

    if (typeof onError === 'function') {
      onError(msg);
    }
    return { ok: false, message: msg };
  }
}

/**
 * หยุดอัดเสียงและส่งไฟล์เสียงไปบันทึก (พร้อมปิดไมโครโฟนทันทีใน onstop)
 */
export function stopVoiceRecording() {
  if (activeRecorder && activeRecorder.state === 'recording') {
    try {
      activeRecorder.stop();
      return;
    } catch (error) {
      logDevError('Failed to stop MediaRecorder gracefully', error);
    }
  }
  releaseMicrophoneStream();
  activeRecorder = null;
}

/**
 * ยกเลิกการอัดเสียงและปิดไฟไมโครโฟนทันที (ใช้เมื่อผู้ใช้เปลี่ยนหน้าหรือกดยกเลิก)
 */
export function cancelVoiceRecording() {
  discardOnStop = true;
  if (activeRecorder && activeRecorder.state !== 'inactive') {
    try {
      activeRecorder.stop();
    } catch (error) {
      logDevError('Failed to abort MediaRecorder', error);
    }
  }
  recordedChunks = [];
  activeRecorder = null;
  releaseMicrophoneStream();
}

// ปิดไมโครโฟนอัตโนมัติทันทีหากผู้ใช้ปิดแท็บหรือออกจากหน้าเว็บ
if (typeof window !== 'undefined') {
  window.addEventListener('pagehide', () => {
    cancelVoiceRecording();
  });
}
