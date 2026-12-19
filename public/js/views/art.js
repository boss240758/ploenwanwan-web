/**
 * มุมที่ 2: ชมศิลป์และฟังเพลิน (Virtual Heritage Tour + Pure Web Audio Thai Melody)
 * - พาชมลวดลายและศิลปกรรมไทยทีละจุดด้วยปุ่มใหญ่ ไม่ต้องจีบนิ้วซูม
 * - มีเสียงบรรยายภาษาไทยแบบลื่นไหล และเสียงระนาดบรรเลงเบาๆ จาก Pure Web Audio API
 */
import { createEl, setText } from '../security/dom.js';
import { ART_TOUR_STOPS } from '../data/m2-content.js';
import { renderThaiArtMotif } from '../services/art-renderer.js';
import { isSpeechSupported, speakThai, stopSpeaking } from '../services/speech.js';
import {
  isAmbientPlaying,
  isWebAudioSupported,
  startAmbientThaiMelody,
  stopAmbientThaiMelody
} from '../services/audio.js';

/**
 * สร้างหน้าจอมุมชมศิลป์
 * @param {{ getSpeechRate: () => number, announce: (msg: string) => void }} context
 * @returns {HTMLElement}
 */
export function createArtView(context) {
  let currentIndex = 0;
  let isNarrating = false;

  const container = createEl('div', { className: 'view-art' });

  const stopBadge = createEl('span', { className: 'badge' });
  const stopTitle = createEl('h2', { id: 'art-tour-heading', className: 'section-title' });
  const stopSubtitle = createEl('p', { className: 'sub-title' });
  const artCanvas = createEl('canvas', {
    id: 'art-tour-canvas',
    className: 'art-canvas',
    attrs: {
      width: '900',
      height: '520',
      role: 'img',
      'aria-label': 'ภาพประกอบศิลปะไทย'
    }
  });
  const narrationText = createEl('p', { className: 'body-text' });
  const detailText = createEl('p', { className: 'body-text' });
  const sourceCreditEl = createEl('p', { className: 'source-credit' });
  const feedbackBanner = createEl('p', {
    id: 'art-feedback-banner',
    className: 'status-banner',
    attrs: { hidden: true }
  });

  const btnNarrate = createEl('button', {
    id: 'btn-art-narrate',
    className: 'btn btn-primary',
    text: 'ฟังเสียงบรรยาย',
    attrs: { type: 'button', 'aria-pressed': 'false' }
  });

  const btnAmbient = createEl('button', {
    id: 'btn-art-ambient',
    className: 'btn btn-secondary',
    text: 'เปิดเสียงระนาดเบาๆ',
    attrs: { type: 'button', 'aria-pressed': 'false' }
  });

  const btnPrev = createEl('button', {
    id: 'btn-art-prev',
    className: 'btn btn-outline',
    text: 'จุดก่อนหน้า',
    attrs: { type: 'button' }
  });

  const btnNext = createEl('button', {
    id: 'btn-art-next',
    className: 'btn btn-outline',
    text: 'ชมจุดถัดไป',
    attrs: { type: 'button' }
  });

  const stopPickButtons = ART_TOUR_STOPS.map((stop, idx) => {
    const btn = createEl('button', {
      className: 'choice-btn choice-btn--center',
      text: `${idx + 1}. ${stop.shortLabel}`,
      attrs: {
        type: 'button',
        'aria-pressed': idx === 0 ? 'true' : 'false'
      }
    });

    btn.addEventListener('click', () => {
      goToStop(idx);
    });

    return btn;
  });

  function showBanner(msg, isWarn = false) {
    setText(feedbackBanner, msg);
    feedbackBanner.className = isWarn ? 'status-banner status-banner--warn' : 'status-banner';
    feedbackBanner.hidden = !msg;
  }

  function updateNarrateButton(speaking) {
    isNarrating = speaking;
    btnNarrate.setAttribute('aria-pressed', speaking ? 'true' : 'false');
    setText(btnNarrate, speaking ? 'หยุดเสียงบรรยาย' : 'ฟังเสียงบรรยาย');
  }

  function updateAmbientButton(playing) {
    btnAmbient.setAttribute('aria-pressed', playing ? 'true' : 'false');
    setText(btnAmbient, playing ? 'หยุดเสียงระนาด' : 'เปิดเสียงระนาดเบาๆ');
  }

  function renderCurrentStop() {
    const stop = ART_TOUR_STOPS[currentIndex] || ART_TOUR_STOPS[0];
    setText(stopBadge, `จุดชมที่ ${currentIndex + 1} จาก ${ART_TOUR_STOPS.length} • ${stop.regionTag}`);
    setText(stopTitle, stop.title);
    setText(stopSubtitle, stop.subtitle);
    setText(narrationText, stop.narration);
    setText(detailText, `จุดชวนสังเกต: ${stop.detailPoint}`);
    setText(sourceCreditEl, stop.sourceCredit);

    renderThaiArtMotif(artCanvas, stop.motifKey);
    artCanvas.setAttribute('aria-label', `ภาพศิลปะไทยเรื่อง ${stop.title}`);

    stopPickButtons.forEach((btn, idx) => {
      btn.setAttribute('aria-pressed', idx === currentIndex ? 'true' : 'false');
    });
  }

  function goToStop(targetIndex) {
    stopSpeaking();
    updateNarrateButton(false);
    currentIndex = (targetIndex + ART_TOUR_STOPS.length) % ART_TOUR_STOPS.length;
    renderCurrentStop();
    const stop = ART_TOUR_STOPS[currentIndex];
    showBanner(`พาชมจุดที่ ${currentIndex + 1}: ${stop.title}`);
    context.announce(`เปลี่ยนเป็นจุดชม ${stop.title}`);
  }

  btnNarrate.addEventListener('click', () => {
    if (isNarrating) {
      stopSpeaking();
      updateNarrateButton(false);
      showBanner('หยุดเสียงบรรยายเรียบร้อยแล้วครับ');
      context.announce('หยุดเสียงบรรยายแล้ว');
      return;
    }

    const stop = ART_TOUR_STOPS[currentIndex] || ART_TOUR_STOPS[0];
    const fullText = `${stop.title} ${stop.narration} ${stop.detailPoint}`;
    const result = speakThai(fullText, {
      rate: context.getSpeechRate(),
      onStart: () => {
        updateNarrateButton(true);
        showBanner('กำลังบรรยายเกร็ดศิลปะให้ฟังครับ');
      },
      onEnd: () => {
        updateNarrateButton(false);
        showBanner('บรรยายจบจุดนี้แล้วครับ กดปุ่มชมจุดถัดไปได้เลย');
      },
      onError: (thaiMessage) => {
        updateNarrateButton(false);
        showBanner(thaiMessage, true);
      }
    });

    if (!result.ok) {
      updateNarrateButton(false);
      showBanner(result.message, true);
    }
  });

  btnAmbient.addEventListener('click', () => {
    if (isAmbientPlaying()) {
      stopAmbientThaiMelody();
      updateAmbientButton(false);
      showBanner('หยุดเสียงระนาดบรรเลงแล้วครับ');
      context.announce('หยุดเสียงระนาดแล้ว');
      return;
    }

    const result = startAmbientThaiMelody();
    if (result.ok) {
      updateAmbientButton(true);
      showBanner(result.message);
      context.announce('เปิดเสียงระนาดบรรเลงเบาๆ แล้ว');
    } else {
      updateAmbientButton(false);
      showBanner(result.message, true);
    }
  });

  btnPrev.addEventListener('click', () => goToStop(currentIndex - 1));
  btnNext.addEventListener('click', () => goToStop(currentIndex + 1));

  if (!isSpeechSupported() && !isWebAudioSupported()) {
    showBanner('หมายเหตุ: อุปกรณ์นี้ไม่รองรับเสียงอัตโนมัติ แต่ท่านสามารถชมภาพและอ่านคำบรรยายตัวใหญ่ได้ตามปกติครับ', true);
  }

  renderCurrentStop();

  const tourCard = createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'art-tour-heading' }
    },
    [
      stopBadge,
      stopTitle,
      stopSubtitle,
      createEl('div', { className: 'art-canvas-wrap' }, [artCanvas]),
      createEl('div', { className: 'btn-group' }, [btnNarrate, btnAmbient, btnPrev, btnNext]),
      feedbackBanner,
      narrationText,
      createEl('div', { className: 'reflection-box' }, [detailText]),
      sourceCreditEl
    ]
  );

  const quickPickCard = createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'art-pick-heading' }
    },
    [
      createEl('h3', {
        id: 'art-pick-heading',
        className: 'section-title',
        text: 'เลือกชมจุดที่สนใจได้ทันที'
      }),
      createEl('p', {
        className: 'muted-text',
        text: 'แตะเลือกชื่อลวดลายหรือศิลปกรรมด้านล่างเพื่อข้ามไปชมได้เลยครับ'
      }),
      createEl('div', { className: 'choice-grid' }, stopPickButtons)
    ]
  );

  container.appendChild(tourCard);
  container.appendChild(quickPickCard);

  return container;
}
