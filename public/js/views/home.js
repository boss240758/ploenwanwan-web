/**
 * มุมที่ 1: หน้าแรก (รับอรุณ, เกร็ดศิลป์ไทยประจำวัน และสตูดิโอการ์ดสวัสดีลายไทย)
 * - สร้างหน้าจอทั้งหมดด้วย Pure DOM API (ห้าม innerHTML / inline style)
 * - ข้อความที่ผู้ใช้พิมพ์บนการ์ดผ่าน sanitizePlainText และวาดด้วย Canvas fillText เท่านั้น
 */
import { APP_CONFIG, logDevError } from '../config.js';
import { createEl, setText } from '../security/dom.js';
import { sanitizePlainText } from '../security/validators.js';
import {
  DAILY_ART_FACTS,
  DAY_THEMES,
  GREETING_WISHES,
  getTodayCultureBundle
} from '../data/culture.js';
import { isSpeechSupported, speakThai, stopSpeaking } from '../services/speech.js';

/**
 * ตัดคำภาษาไทยให้พอดีความกว้าง Canvas ด้วย Intl.Segmenter มาตรฐานของเบราว์เซอร์
 * @param {CanvasRenderingContext2D} ctx
 * @param {string} text
 * @param {number} maxWidth
 * @returns {string[]}
 */
function wrapThaiText(ctx, text, maxWidth) {
  const clean = sanitizePlainText(text, APP_CONFIG.LIMITS.MAX_CARD_TEXT_LENGTH);
  if (!clean) {
    return [];
  }

  let tokens;
  if (typeof Intl !== 'undefined' && typeof Intl.Segmenter === 'function') {
    const segmenter = new Intl.Segmenter('th', { granularity: 'word' });
    tokens = Array.from(segmenter.segment(clean), (seg) => seg.segment);
  } else {
    tokens = Array.from(clean);
  }

  const lines = [];
  let currentLine = '';

  for (const token of tokens) {
    const testLine = currentLine + token;
    if (ctx.measureText(testLine).width <= maxWidth || currentLine === '') {
      currentLine = testLine;
    } else {
      lines.push(currentLine.trim());
      currentLine = token.trimStart();
    }
  }

  if (currentLine.trim()) {
    lines.push(currentLine.trim());
  }

  return lines.slice(0, 4);
}

/**
 * วาดดอกบัวไทยแบบเรียบง่ายบน Canvas
 * @param {CanvasRenderingContext2D} ctx
 * @param {number} cx
 * @param {number} cy
 * @param {string} accentColor
 */
function drawLotusEmblem(ctx, cx, cy, accentColor) {
  ctx.save();
  ctx.translate(cx, cy);

  // กลีบข้างซ้าย-ขวาชั้นนอก
  ctx.fillStyle = '#D98B48';
  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.quadraticCurveTo(-48, 22, -62, -10);
  ctx.quadraticCurveTo(-24, -4, 0, 32);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 32);
  ctx.quadraticCurveTo(48, 22, 62, -10);
  ctx.quadraticCurveTo(24, -4, 0, 32);
  ctx.fill();

  // กลีบข้างซ้าย-ขวาชั้นกลาง
  ctx.fillStyle = accentColor;
  ctx.globalAlpha = 0.78;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.quadraticCurveTo(-36, 6, -34, -36);
  ctx.quadraticCurveTo(-8, -16, 0, 28);
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.quadraticCurveTo(36, 6, 34, -36);
  ctx.quadraticCurveTo(8, -16, 0, 28);
  ctx.fill();

  // กลีบกลาง
  ctx.globalAlpha = 1;
  ctx.fillStyle = accentColor;
  ctx.beginPath();
  ctx.moveTo(0, 28);
  ctx.quadraticCurveTo(-24, -12, 0, -56);
  ctx.quadraticCurveTo(24, -12, 0, 28);
  ctx.fill();

  // เกสรทอง
  ctx.fillStyle = '#F6D07A';
  ctx.beginPath();
  ctx.arc(0, -4, 9, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/**
 * วาดการ์ดสวัสดีประจำวันลายไทยลงบน HTML5 Canvas (ขนาด 900x600 คมชัด)
 * @param {HTMLCanvasElement} canvas
 * @param {{ dayIndex: number, wishText: string, customNote: string, thaiDateText: string }} state
 */
function renderGreetingCanvas(canvas, state) {
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    return;
  }

  const width = canvas.width;
  const height = canvas.height;
  const theme = DAY_THEMES[state.dayIndex] || DAY_THEMES[0];

  // พื้นหลังสีประจำวันโทนอบอุ่นสบายตา
  ctx.fillStyle = theme.cardBg;
  ctx.fillRect(0, 0, width, height);

  // กรอบลายไทยสองชั้น
  ctx.strokeStyle = theme.cardBorder;
  ctx.lineWidth = 14;
  ctx.strokeRect(24, 24, width - 48, height - 48);

  ctx.strokeStyle = '#C89B54';
  ctx.lineWidth = 4;
  ctx.strokeRect(44, 44, width - 88, height - 88);

  // ลวดลายมุมกรอบทั้ง 4 มุม
  const corners = [
    [62, 62],
    [width - 62, 62],
    [62, height - 62],
    [width - 62, height - 62]
  ];
  ctx.fillStyle = theme.accentColor;
  for (const [x, y] of corners) {
    ctx.beginPath();
    ctx.arc(x, y, 8, 0, Math.PI * 2);
    ctx.fill();
  }

  // ดอกบัวประดับด้านบน
  drawLotusEmblem(ctx, width / 2, 134, theme.accentColor);

  // หัวเรื่องวันประจำสัปดาห์
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = theme.accentColor;
  ctx.font = '700 44px Sarabun, Leelawadee UI, Tahoma, sans-serif';
  ctx.fillText(`สวัสดี${theme.dayName}`, width / 2, 224);

  // เส้นคั่นสีทอง
  ctx.strokeStyle = '#C89B54';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(width / 2 - 140, 262);
  ctx.lineTo(width / 2 + 140, 262);
  ctx.stroke();

  // ข้อความคำอวยพร (คัดกรองและตัดบรรทัดภาษาไทย)
  const mainMessage = state.customNote
    ? sanitizePlainText(state.customNote, APP_CONFIG.LIMITS.MAX_CARD_TEXT_LENGTH)
    : state.wishText;

  ctx.fillStyle = '#2B1B10';
  ctx.font = '700 32px Sarabun, Leelawadee UI, Tahoma, sans-serif';
  const lines = wrapThaiText(ctx, mainMessage, width - 160);
  const startY = lines.length <= 2 ? 344 : 318;
  const lineHeight = 48;

  lines.forEach((line, index) => {
    ctx.fillText(line, width / 2, startY + index * lineHeight);
  });

  // แถบล่างแสดงชื่อแอป (ไม่ใส่ข้อมูลส่วนตัว)
  ctx.fillStyle = theme.badgeBg;
  ctx.fillRect(60, height - 116, width - 120, 52);

  ctx.fillStyle = theme.accentColor;
  ctx.font = '700 22px Sarabun, Leelawadee UI, Tahoma, sans-serif';
  ctx.fillText(`${APP_CONFIG.APP_NAME} — ${theme.colorName} | ${state.thaiDateText}`, width / 2, height - 90);
}

/**
 * บันทึกภาพการ์ดจาก Canvas เป็นไฟล์ .png ลงเครื่องอย่างปลอดภัย
 * @param {HTMLCanvasElement} canvas
 * @param {number} dayIndex
 * @param {(msg: string, isWarn?: boolean) => void} onFeedback
 */
function downloadCardPng(canvas, dayIndex, onFeedback) {
  try {
    const safeDayNum = Number.isInteger(dayIndex) && dayIndex >= 0 && dayIndex <= 6 ? dayIndex : 0;
    const fileName = `ploenwanwan-greeting-day-${safeDayNum}.png`;

    if (typeof canvas.toBlob === 'function') {
      canvas.toBlob((blob) => {
        if (!blob || blob.type !== 'image/png') {
          onFeedback('ไม่สามารถสร้างไฟล์ภาพการ์ดได้ในขณะนี้ครับ', true);
          return;
        }
        const objectUrl = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = objectUrl;
        link.download = fileName;
        link.rel = 'noopener noreferrer';
        document.body.appendChild(link);
        link.click();
        link.remove();
        window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
        onFeedback('บันทึกภาพการ์ดสวัสดีลงเครื่องเรียบร้อยแล้วครับ ท่านสามารถส่งต่อให้ลูกหลานหรือเพื่อนได้เลย');
      }, 'image/png');
    } else {
      onFeedback('เบราว์เซอร์นี้ยังไม่รองรับการบันทึกภาพอัตโนมัติครับ', true);
    }
  } catch (error) {
    logDevError('Card PNG download failed', error);
    onFeedback('ไม่สามารถบันทึกภาพการ์ดได้ในขณะนี้ กรุณาลองใหม่อีกครั้งนะครับ', true);
  }
}

/**
 * สร้างหน้าจอหลัก (มุมที่ 1: หน้าแรก)
 * @param {{ getSpeechRate: () => number, announce: (msg: string) => void }} context
 * @returns {HTMLElement}
 */
export function createHomeView(context) {
  const bundle = getTodayCultureBundle();
  const container = createEl('div', { className: 'view-home' });

  let selectedArtIndex = bundle.dailyArt.dayIndex;
  let isReadingArt = false;

  const cardState = {
    dayIndex: bundle.dayTheme.dayIndex,
    wishText: bundle.dayTheme.defaultGreeting,
    customNote: '',
    thaiDateText: bundle.thaiDateText
  };

  // --- ส่วนที่ 1: การ์ดทักทายรับอรุณ ---
  const welcomeCard = createEl(
    'section',
    {
      className: `card card--highlight day-theme-${bundle.dayTheme.dayIndex}`,
      attrs: { 'aria-labelledby': 'home-welcome-heading' }
    },
    [
      createEl('span', {
        className: 'badge',
        text: `${bundle.dayTheme.dayName} • ${bundle.dayTheme.colorName}`
      }),
      createEl('h2', {
        id: 'home-welcome-heading',
        className: 'section-title',
        text: bundle.timeGreeting
      }),
      createEl('p', {
        className: 'body-text',
        text: `วันนี้ตรงกับ${bundle.thaiDateText} ขอเชิญพักผ่อนสบายๆ ที่ชานเรือน เพลินวันวาน ครับ`
      })
    ]
  );

  // --- ส่วนที่ 2: เกร็ดศิลปวัฒนธรรมไทยประจำวัน ---
  const artCategoryBadge = createEl('span', { className: 'badge' });
  const artTitleEl = createEl('h3', { className: 'section-title', id: 'daily-art-title' });
  const artSummaryEl = createEl('p', { className: 'sub-title' });
  const artStoryEl = createEl('p', { className: 'body-text' });
  const artReflectionText = createEl('p', { className: 'body-text' });
  const artSourceEl = createEl('p', { className: 'source-credit' });
  const speechFeedbackEl = createEl('p', { className: 'status-banner', attrs: { hidden: true } });

  const btnSpeakArt = createEl('button', {
    id: 'btn-speak-art',
    className: 'btn btn-primary',
    text: 'อ่านเรื่องนี้ให้ฟัง',
    attrs: { type: 'button', 'aria-pressed': 'false' }
  });

  const btnPrevArt = createEl('button', {
    className: 'btn btn-outline',
    text: 'เรื่องก่อนหน้า',
    attrs: { type: 'button' }
  });

  const btnNextArt = createEl('button', {
    className: 'btn btn-outline',
    text: 'อ่านเรื่องถัดไป',
    attrs: { type: 'button' }
  });

  function updateSpeechButtonUI(speaking) {
    isReadingArt = speaking;
    btnSpeakArt.setAttribute('aria-pressed', speaking ? 'true' : 'false');
    setText(btnSpeakArt, speaking ? 'หยุดอ่านเสียง' : 'อ่านเรื่องนี้ให้ฟัง');
  }

  function showSpeechBanner(msg, isWarn = false) {
    setText(speechFeedbackEl, msg);
    speechFeedbackEl.className = isWarn ? 'status-banner status-banner--warn' : 'status-banner';
    speechFeedbackEl.hidden = !msg;
  }

  function renderSelectedArt() {
    const item = DAILY_ART_FACTS[selectedArtIndex] || DAILY_ART_FACTS[0];
    setText(artCategoryBadge, `เกร็ดศิลป์ที่ ${selectedArtIndex + 1} จาก ${DAILY_ART_FACTS.length} • ${item.category}`);
    setText(artTitleEl, item.title);
    setText(artSummaryEl, item.shortSummary);
    setText(artStoryEl, item.story);
    setText(artReflectionText, `ชวนคุยคลายเหงา: ${item.reflectionPrompt}`);
    setText(artSourceEl, item.sourceCredit);
  }

  btnSpeakArt.addEventListener('click', () => {
    if (isReadingArt) {
      stopSpeaking();
      updateSpeechButtonUI(false);
      showSpeechBanner('หยุดอ่านเสียงเรียบร้อยแล้วครับ');
      context.announce('หยุดอ่านเสียงแล้ว');
      return;
    }

    const item = DAILY_ART_FACTS[selectedArtIndex] || DAILY_ART_FACTS[0];
    const fullSpeech = `${item.title} ${item.story} ${item.reflectionPrompt}`;

    const result = speakThai(fullSpeech, {
      rate: context.getSpeechRate(),
      onStart: () => {
        updateSpeechButtonUI(true);
        showSpeechBanner('กำลังอ่านเกร็ดศิลป์ให้ฟังครับ (กดปุ่มเดิมอีกครั้งเพื่อหยุด)');
      },
      onEnd: () => {
        updateSpeechButtonUI(false);
        showSpeechBanner('อ่านจบเรียบร้อยแล้วครับ');
      },
      onError: (thaiMessage) => {
        updateSpeechButtonUI(false);
        showSpeechBanner(thaiMessage, true);
      }
    });

    if (!result.ok) {
      updateSpeechButtonUI(false);
      showSpeechBanner(result.message, true);
    }
  });

  btnPrevArt.addEventListener('click', () => {
    stopSpeaking();
    updateSpeechButtonUI(false);
    showSpeechBanner('');
    selectedArtIndex = (selectedArtIndex - 1 + DAILY_ART_FACTS.length) % DAILY_ART_FACTS.length;
    renderSelectedArt();
    context.announce(`เปลี่ยนเป็นเรื่อง ${DAILY_ART_FACTS[selectedArtIndex].title}`);
  });

  btnNextArt.addEventListener('click', () => {
    stopSpeaking();
    updateSpeechButtonUI(false);
    showSpeechBanner('');
    selectedArtIndex = (selectedArtIndex + 1) % DAILY_ART_FACTS.length;
    renderSelectedArt();
    context.announce(`เปลี่ยนเป็นเรื่อง ${DAILY_ART_FACTS[selectedArtIndex].title}`);
  });

  if (!isSpeechSupported()) {
    showSpeechBanner('หมายเหตุ: อุปกรณ์นี้ไม่รองรับเสียงอ่านอัตโนมัติ แต่ท่านสามารถอ่านเนื้อหาตัวอักษรใหญ่ได้ตามปกติครับ', true);
  }

  renderSelectedArt();

  const dailyArtCard = createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'daily-art-title' }
    },
    [
      artCategoryBadge,
      artTitleEl,
      artSummaryEl,
      artStoryEl,
      createEl('div', { className: 'reflection-box' }, [artReflectionText]),
      artSourceEl,
      createEl('div', { className: 'btn-group' }, [btnSpeakArt, btnPrevArt, btnNextArt]),
      speechFeedbackEl
    ]
  );

  // --- ส่วนที่ 3: สตูดิโอสร้างการ์ดสวัสดีประจำวันลายไทย ---
  const greetingCanvas = createEl('canvas', {
    id: 'greeting-card-canvas',
    className: 'greeting-canvas',
    attrs: {
      width: '900',
      height: '600',
      role: 'img',
      'aria-label': 'ตัวอย่างภาพการ์ดสวัสดีประจำวันลายไทย'
    }
  });

  const cardStatusBanner = createEl('p', {
    id: 'card-status-banner',
    className: 'status-banner',
    attrs: { hidden: true }
  });

  const customPreviewNote = createEl('p', {
    id: 'card-preview-text',
    className: 'muted-text'
  });

  function showCardFeedback(msg, isWarn = false) {
    setText(cardStatusBanner, msg);
    cardStatusBanner.className = isWarn ? 'status-banner status-banner--warn' : 'status-banner';
    cardStatusBanner.hidden = !msg;
    if (msg) {
      context.announce(msg);
    }
  }

  function refreshGreetingCard() {
    renderGreetingCanvas(greetingCanvas, cardState);
    const activeTheme = DAY_THEMES[cardState.dayIndex] || DAY_THEMES[0];
    const activeText = cardState.customNote || cardState.wishText;
    setText(customPreviewNote, `ข้อความบนการ์ดตอนนี้ (${activeTheme.dayName}): ${activeText}`);
    greetingCanvas.setAttribute('aria-label', `ภาพการ์ดสวัสดี${activeTheme.dayName}: ${activeText}`);
  }

  // ปุ่มเลือกวันทั้ง 7 วัน
  const dayButtons = DAY_THEMES.map((day) => {
    const btn = createEl('button', {
      className: 'choice-btn choice-btn--center',
      text: day.dayName,
      attrs: {
        type: 'button',
        'aria-pressed': day.dayIndex === cardState.dayIndex ? 'true' : 'false'
      }
    });

    btn.addEventListener('click', () => {
      cardState.dayIndex = day.dayIndex;
      if (!cardState.customNote) {
        cardState.wishText = day.defaultGreeting;
      }
      dayButtons.forEach((b, idx) => {
        b.setAttribute('aria-pressed', idx === day.dayIndex ? 'true' : 'false');
      });
      refreshGreetingCard();
      showCardFeedback(`เปลี่ยนสีการ์ดเป็น${day.dayName} (${day.colorName}) แล้วครับ`);
    });

    return btn;
  });

  // ปุ่มเลือกคำอวยพรสำเร็จรูป
  const wishButtons = GREETING_WISHES.map((wish, index) => {
    const btn = createEl('button', {
      className: 'choice-btn',
      text: wish,
      attrs: {
        type: 'button',
        'aria-pressed': 'false'
      }
    });

    btn.addEventListener('click', () => {
      cardState.wishText = wish;
      cardState.customNote = '';
      customInput.value = '';
      wishButtons.forEach((b, idx) => {
        b.setAttribute('aria-pressed', idx === index ? 'true' : 'false');
      });
      refreshGreetingCard();
      showCardFeedback('เปลี่ยนคำอวยพรบนการ์ดเรียบร้อยแล้วครับ');
    });

    return btn;
  });

  // ช่องพิมพ์คำอวยพรเพิ่มเติม (ทางเลือก — คัดกรองด้วย sanitizePlainText เสมอ)
  const customInput = createEl('input', {
    id: 'custom-greeting-input',
    className: 'text-input',
    attrs: {
      type: 'text',
      maxlength: String(APP_CONFIG.LIMITS.MAX_CARD_TEXT_LENGTH),
      autocomplete: 'off',
      placeholder: 'ไม่บังคับ เช่น ขอให้หลานๆ เดินทางปลอดภัยนะลูก'
    }
  });

  customInput.addEventListener('input', () => {
    cardState.customNote = sanitizePlainText(customInput.value, APP_CONFIG.LIMITS.MAX_CARD_TEXT_LENGTH);
    wishButtons.forEach((b) => b.setAttribute('aria-pressed', 'false'));
    refreshGreetingCard();
  });

  const btnDownloadCard = createEl('button', {
    id: 'btn-download-card',
    className: 'btn btn-secondary btn-block',
    text: 'บันทึกภาพการ์ดสวัสดี (.png) ลงเครื่อง',
    attrs: { type: 'button' }
  });

  btnDownloadCard.addEventListener('click', () => {
    downloadCardPng(greetingCanvas, cardState.dayIndex, showCardFeedback);
  });

  refreshGreetingCard();
  if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
    document.fonts.ready.then(() => {
      refreshGreetingCard();
    });
  }

  const greetingCardSection = createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'greeting-studio-title' }
    },
    [
      createEl('span', { className: 'badge', text: 'ส่งต่อความปรารถนาดี' }),
      createEl('h2', {
        id: 'greeting-studio-title',
        className: 'section-title',
        text: 'สร้างการ์ดสวัสดีประจำวันลายไทย'
      }),
      createEl('p', {
        className: 'body-text',
        text: 'แตะเลือกวันและคำอวยพรที่ถูกใจ แล้วกดปุ่มบันทึกภาพเพื่อส่งให้ลูกหลานหรือเพื่อนในกลุ่มได้เลยครับ'
      }),
      createEl('div', { className: 'card-canvas-wrap' }, [greetingCanvas]),
      customPreviewNote,
      createEl('p', { className: 'field-label', text: '1. เลือกสีประจำวัน:' }),
      createEl('div', { className: 'choice-grid' }, dayButtons),
      createEl('p', { className: 'field-label', text: '2. แตะเลือกคำอวยพรสำเร็จรูป:' }),
      createEl('div', { className: 'choice-list' }, wishButtons),
      createEl('div', { className: 'field-group' }, [
        createEl('label', {
          className: 'field-label',
          text: '3. หรือพิมพ์คำอวยพรสั้นๆ เอง (ไม่บังคับ — ห้ามใส่ข้อมูลส่วนตัวหรือเบอร์โทร):',
          attrs: { for: 'custom-greeting-input' }
        }),
        customInput
      ]),
      createEl('div', { className: 'btn-group' }, [btnDownloadCard]),
      cardStatusBanner
    ]
  );

  container.appendChild(welcomeCard);
  container.appendChild(dailyArtCard);
  container.appendChild(greetingCardSection);

  return container;
}
