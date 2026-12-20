/**
 * มุมที่ 4: บันทึกเสียงภูมิปัญญา (Voice Legacy — Security-First & Senior-First)
 * - ไม่ขอสิทธิ์ไมโครโฟนตอนเปิดหน้า จะแสดงคำอธิบายภาษาไทยชัดเจนและขอสิทธิ์เฉพาะเมื่อผู้ใช้กดยืนยันเท่านั้น
 * - แสดงสถานะและเวลาขณะอัดชัดเจน (จำกัดสูงสุด 3 นาที/คลิป) และปิดไมโครโฟนทันทีเมื่อหยุดหรือเปลี่ยนหน้า
 * - บันทึกเสียงเฉพาะใน IndexedDB ของเครื่องผู้ใช้เท่านั้น ไม่มีการส่งออกนอกเครื่อง
 * - ไม่ใช้ window.alert() หรือ window.confirm() (ใช้ปุ่มยืนยันแบบอินไลน์ขนาดใหญ่แทน)
 */
import { APP_CONFIG, logDevError } from '../config.js';
import { clearEl, createEl, setText } from '../security/dom.js';
import { sanitizePlainText } from '../security/validators.js';
import { WISDOM_TOPICS } from '../data/m3-content.js';
import {
  MAX_RECORDING_SECONDS,
  MAX_VOICE_NOTES,
  deleteVoiceNote,
  listVoiceNotes,
  saveVoiceNote
} from '../services/wisdom-db.js';
import {
  cancelVoiceRecording,
  isRecordingSupported,
  startVoiceRecording,
  stopVoiceRecording
} from '../services/recorder.js';

const activeBlobUrls = new Set();

const COVER_SUBTITLES = [
  'สูตรเด็ดและเคล็ดลับรสมือบ้านเรา',
  'เรื่องเล่าวัยเยาว์ที่นึกถึงทีไรก็ยิ้มได้',
  'คำสอนใจจากประสบการณ์ชีวิตจริง'
];

/**
 * ล้าง URL ชั่วคราวของไฟล์เสียงทั้งหมดเมื่อเปลี่ยนหน้าหรือวาดรายการใหม่ ป้องกันหน่วยความจำรั่วไหล
 */
export function cleanupWisdomResources() {
  cancelVoiceRecording();
  for (const url of activeBlobUrls) {
    try {
      URL.revokeObjectURL(url);
    } catch (error) {
      logDevError('Failed to revoke audio blob URL', error);
    }
  }
  activeBlobUrls.clear();
}

/**
 * แปลงจำนวนวินาทีเป็นรูปแบบ นาที:วินาที (เช่น 01:25)
 * @param {number} totalSeconds
 * @returns {string}
 */
function formatDuration(totalSeconds) {
  const safe = Math.max(0, Math.floor(Number(totalSeconds) || 0));
  const mins = String(Math.floor(safe / 60)).padStart(2, '0');
  const secs = String(safe % 60).padStart(2, '0');
  return `${mins}:${secs}`;
}

/**
 * แปลงเวลาบันทึกเป็นวันที่ภาษาไทยอ่านง่าย
 * @param {number} timestamp
 * @returns {string}
 */
function formatThaiTimestamp(timestamp) {
  const d = new Date(timestamp);
  if (Number.isNaN(d.getTime())) {
    return 'บันทึกไว้ในเครื่อง';
  }
  const months = [
    'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
    'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
  ];
  const day = d.getDate();
  const month = months[d.getMonth()];
  const year = d.getFullYear() + 543;
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  return `${day} ${month} ${year} เวลา ${hh}:${mm} น.`;
}

/**
 * ดาวน์โหลดไฟล์เสียงลงเครื่องเพื่อส่งต่อให้ลูกหลานฟัง
 * @param {{ title: string, mimeType: string, audioBlob: Blob, createdAt: number }} record
 * @param {(msg: string, isWarn?: boolean) => void} onFeedback
 */
function downloadVoiceFile(record, onFeedback) {
  try {
    const ext = record.mimeType.includes('mp4')
      ? 'm4a'
      : record.mimeType.includes('ogg')
        ? 'ogg'
        : 'webm';
    const fileName = `ploenwanwan-wisdom-${record.createdAt}.${ext}`;
    const objectUrl = URL.createObjectURL(record.audioBlob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = fileName;
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    onFeedback('บันทึกไฟล์เสียงลงเครื่องเรียบร้อยแล้วครับ ท่านสามารถส่งให้ลูกหลานฟังได้เลย');
  } catch (error) {
    logDevError('Voice download failed', error);
    onFeedback('ไม่สามารถบันทึกไฟล์เสียงลงเครื่องได้ในขณะนี้ครับ', true);
  }
}

/**
 * สร้างหน้าจอมุมบันทึกเสียงภูมิปัญญา
 * @param {{ announce: (msg: string) => void }} context
 * @returns {HTMLElement}
 */
export function createWisdomView(context) {
  let selectedTopic = WISDOM_TOPICS[0];
  let pendingDeleteId = null;

  const container = createEl('div', { className: 'view-wisdom' });

  const topicPromptText = createEl('p', {
    id: 'wisdom-topic-prompt',
    className: 'body-text',
    text: `คำถามชวนเล่า: ${selectedTopic.prompt}`
  });

  // การ์ดภาพปก 3 หมวดหลัก (แตะเพื่อเลือกหัวข้อได้จริง)
  const featuredCovers = WISDOM_TOPICS.slice(0, 3).map((topic, idx) =>
    createEl(
      'button',
      {
        className: 'wisdom-cover',
        attrs: {
          type: 'button',
          'aria-pressed': idx === 0 ? 'true' : 'false'
        },
        events: {
          click: () => selectTopicByIndex(idx)
        }
      },
      [
        createEl('span', { className: 'wisdom-cover__media' }, [
          createEl('img', {
            attrs: {
              src: topic.imageSrc,
              alt: '',
              width: '480',
              height: '360',
              decoding: 'async'
            }
          })
        ]),
        createEl('span', { className: 'wisdom-cover__caption' }, [
          createEl('span', { className: 'wisdom-cover__title', text: topic.label }),
          createEl('span', { className: 'wisdom-cover__desc', text: COVER_SUBTITLES[idx] })
        ])
      ]
    )
  );

  // ปุ่มเลือกหัวข้อชวนคุยทั้ง 5 หัวข้อ
  const topicButtons = WISDOM_TOPICS.map((topic, idx) =>
    createEl('button', {
      className: 'choice-btn choice-btn--center',
      text: topic.label,
      attrs: {
        type: 'button',
        'aria-pressed': idx === 0 ? 'true' : 'false'
      },
      events: {
        click: () => selectTopicByIndex(idx)
      }
    })
  );

  function selectTopicByIndex(idx) {
    const topic = WISDOM_TOPICS[idx] || WISDOM_TOPICS[0];
    selectedTopic = topic;
    topicButtons.forEach((b, i) => {
      b.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
    });
    featuredCovers.forEach((card, i) => {
      card.setAttribute('aria-pressed', i === idx ? 'true' : 'false');
    });
    setText(topicPromptText, `คำถามชวนเล่า: ${topic.prompt}`);
    context.announce(`เลือกหัวข้อ ${topic.label}`);
  }

  const titleInput = createEl('input', {
    id: 'wisdom-title-input',
    className: 'text-input',
    attrs: {
      type: 'text',
      maxlength: String(APP_CONFIG.LIMITS.MAX_NOTE_TITLE_LENGTH),
      autocomplete: 'off',
      placeholder: 'ไม่บังคับ เช่น สูตรขนมตาลคุณยาย หรือ เรื่องเล่าสมัยเด็ก'
    }
  });

  const feedbackBanner = createEl('p', {
    id: 'wisdom-feedback-banner',
    className: 'status-banner',
    attrs: { hidden: true }
  });

  const btnPrepareRecord = createEl('button', {
    id: 'btn-wisdom-prepare-record',
    className: 'btn btn-primary btn-block',
    text: 'กดอัดเสียงเล่าเรื่อง',
    attrs: { type: 'button' }
  });

  const btnConfirmMic = createEl('button', {
    id: 'btn-wisdom-confirm-mic',
    className: 'btn btn-secondary',
    text: 'อนุญาตและเริ่มอัดเสียงตอนนี้',
    attrs: { type: 'button' }
  });

  const btnCancelConsent = createEl('button', {
    id: 'btn-wisdom-cancel-consent',
    className: 'btn btn-outline',
    text: 'ยังไม่ใช้ไมโครโฟนตอนนี้',
    attrs: { type: 'button' }
  });

  const micConsentBox = createEl(
    'div',
    {
      id: 'mic-consent-box',
      className: 'mic-consent-box',
      attrs: { hidden: true, role: 'region', 'aria-labelledby': 'mic-consent-heading' }
    },
    [
      createEl('h3', {
        id: 'mic-consent-heading',
        className: 'section-title',
        text: 'ขออนุญาตใช้ไมโครโฟนเพื่ออัดเสียงในเครื่องของท่าน'
      }),
      createEl('p', {
        className: 'body-text',
        text: 'แอปขอใช้ไมโครโฟนเพื่ออัดเสียงเก็บไว้ในเครื่องของท่านเท่านั้น ไม่มีการส่งเสียงไปที่อื่น และจะปิดไมโครโฟนทันทีเมื่อท่านกดหยุดหรือเปลี่ยนหน้าครับ (อัดได้สูงสุด 3 นาทีต่อคลิป)'
      }),
      createEl('div', { className: 'btn-group' }, [btnConfirmMic, btnCancelConsent])
    ]
  );

  const recordingTimerEl = createEl('p', {
    id: 'wisdom-recording-timer',
    className: 'recording-timer',
    text: `กำลังอัดเสียง 00:00 / ${formatDuration(MAX_RECORDING_SECONDS)}`
  });

  const btnStopRecord = createEl('button', {
    id: 'btn-wisdom-stop-record',
    className: 'btn btn-danger',
    text: 'หยุดและบันทึกเสียง',
    attrs: { type: 'button' }
  });

  const btnAbortRecord = createEl('button', {
    id: 'btn-wisdom-abort-record',
    className: 'btn btn-outline',
    text: 'ยกเลิกการอัดนี้',
    attrs: { type: 'button' }
  });

  const recordingPanel = createEl(
    'div',
    {
      id: 'wisdom-recording-panel',
      className: 'recording-panel',
      attrs: { hidden: true, role: 'region', 'aria-labelledby': 'recording-active-heading' }
    },
    [
      createEl('h3', {
        id: 'recording-active-heading',
        className: 'section-title',
        text: 'ไมโครโฟนกำลังทำงาน — เชิญเล่าเรื่องสบายๆ ได้เลยครับ'
      }),
      recordingTimerEl,
      createEl('div', { className: 'btn-group' }, [btnStopRecord, btnAbortRecord])
    ]
  );

  const libraryCountBadge = createEl('span', {
    id: 'wisdom-count-badge',
    className: 'badge',
    text: 'คลังเสียงในเครื่องของท่าน'
  });
  const libraryListContainer = createEl('div', {
    id: 'wisdom-library-list',
    className: 'voice-list'
  });

  function showBanner(msg, isWarn = false) {
    setText(feedbackBanner, msg);
    feedbackBanner.className = isWarn ? 'status-banner status-banner--warn' : 'status-banner';
    feedbackBanner.hidden = !msg;
    if (msg) {
      context.announce(msg);
    }
  }

  function setIdleUI() {
    btnPrepareRecord.hidden = false;
    micConsentBox.hidden = true;
    recordingPanel.hidden = true;
  }

  function setConsentUI() {
    btnPrepareRecord.hidden = true;
    micConsentBox.hidden = false;
    recordingPanel.hidden = true;
  }

  function setRecordingUI() {
    btnPrepareRecord.hidden = true;
    micConsentBox.hidden = true;
    recordingPanel.hidden = false;
  }

  async function renderVoiceLibrary() {
    for (const url of activeBlobUrls) {
      try {
        URL.revokeObjectURL(url);
      } catch (error) {
        logDevError('Failed to revoke stale blob URL', error);
      }
    }
    activeBlobUrls.clear();
    clearEl(libraryListContainer);

    const res = await listVoiceNotes();
    if (!res.ok) {
      setText(libraryCountBadge, 'คลังเสียงในเครื่อง');
      libraryListContainer.appendChild(
        createEl('p', { className: 'muted-text', text: res.message || 'ไม่สามารถอ่านคลังเสียงได้ครับ' })
      );
      return;
    }

    setText(
      libraryCountBadge,
      `คลังเสียงในเครื่อง: ${res.items.length} จากสูงสุด ${MAX_VOICE_NOTES} รายการ`
    );

    if (res.items.length === 0) {
      libraryListContainer.appendChild(
        createEl('p', {
          className: 'body-text',
          text: 'ยังไม่มีเสียงที่บันทึกไว้ครับ ลองเลือกหัวข้อชวนคุยด้านบนแล้วกดอัดเสียงเล่าเรื่องเก็บไว้ให้ลูกหลานฟังได้เลยนะครับ'
        })
      );
      return;
    }

    for (const record of res.items) {
      const blobUrl = URL.createObjectURL(record.audioBlob);
      activeBlobUrls.add(blobUrl);

      const audioEl = createEl('audio', {
        className: 'voice-audio-player',
        attrs: {
          controls: true,
          src: blobUrl,
          'aria-label': `เครื่องเล่นเสียงเรื่อง ${record.title}`
        }
      });

      const btnSaveToDevice = createEl('button', {
        className: 'btn btn-outline',
        text: 'บันทึกไฟล์เสียงลงเครื่อง',
        attrs: { type: 'button' }
      });
      btnSaveToDevice.addEventListener('click', () => {
        downloadVoiceFile(record, showBanner);
      });

      const actionButtons = [btnSaveToDevice];

      if (pendingDeleteId === record.id) {
        const btnConfirmDelete = createEl('button', {
          className: 'btn btn-danger',
          text: 'ยืนยันลบเสียงนี้',
          attrs: { type: 'button' }
        });
        btnConfirmDelete.addEventListener('click', async () => {
          pendingDeleteId = null;
          const delRes = await deleteVoiceNote(record.id);
          showBanner(delRes.message, !delRes.ok);
          await renderVoiceLibrary();
        });

        const btnCancelDelete = createEl('button', {
          className: 'btn btn-outline',
          text: 'ยกเลิกการลบ',
          attrs: { type: 'button' }
        });
        btnCancelDelete.addEventListener('click', () => {
          pendingDeleteId = null;
          renderVoiceLibrary();
        });

        actionButtons.push(btnConfirmDelete, btnCancelDelete);
      } else {
        const btnAskDelete = createEl('button', {
          className: 'btn btn-outline',
          text: 'ลบเสียงนี้',
          attrs: { type: 'button' }
        });
        btnAskDelete.addEventListener('click', () => {
          pendingDeleteId = record.id;
          renderVoiceLibrary();
          context.announce(`กรุณากดยืนยันหากต้องการลบเสียงเรื่อง ${record.title}`);
        });
        actionButtons.push(btnAskDelete);
      }

      const itemCard = createEl('article', { className: 'voice-item' }, [
        createEl('h4', { className: 'voice-item__title', text: record.title }),
        createEl('p', {
          className: 'muted-text',
          text: `หัวข้อ: ${record.promptTopic} • ความยาว ${formatDuration(record.durationSec)} • ${formatThaiTimestamp(record.createdAt)}`
        }),
        audioEl,
        createEl('div', { className: 'btn-group' }, actionButtons)
      ]);

      libraryListContainer.appendChild(itemCard);
    }
  }

  btnPrepareRecord.addEventListener('click', () => {
    if (!isRecordingSupported()) {
      showBanner('อุปกรณ์หรือเบราว์เซอร์นี้ยังไม่รองรับการอัดเสียงผ่านไมโครโฟนครับ', true);
      return;
    }
    setConsentUI();
    context.announce('กรุณาอ่านคำอธิบายการใช้ไมโครโฟนและกดอนุญาตหากต้องการเริ่มอัดเสียงครับ');
  });

  btnCancelConsent.addEventListener('click', () => {
    setIdleUI();
    showBanner('ยกเลิกการขอใช้ไมโครโฟนแล้วครับ');
  });

  btnConfirmMic.addEventListener('click', async () => {
    const chosenTitle =
      sanitizePlainText(titleInput.value, APP_CONFIG.LIMITS.MAX_NOTE_TITLE_LENGTH) ||
      selectedTopic.label;
    const chosenTopicLabel = selectedTopic.label;

    const startRes = await startVoiceRecording({
      onTick: (elapsed, maxSec) => {
        setText(
          recordingTimerEl,
          `กำลังอัดเสียง ${formatDuration(elapsed)} / ${formatDuration(maxSec)}`
        );
      },
      onComplete: async ({ blob, mimeType, durationSec, hitMaxLimit }) => {
        setIdleUI();
        const saveRes = await saveVoiceNote({
          title: chosenTitle,
          promptTopic: chosenTopicLabel,
          durationSec,
          mimeType,
          audioBlob: blob
        });
        if (saveRes.ok) {
          titleInput.value = '';
          const extraMsg = hitMaxLimit
            ? ' (ครบเวลาสูงสุด 3 นาที ระบบหยุดและปิดไมโครโฟนให้อัตโนมัติแล้วครับ)'
            : '';
          showBanner(`${saveRes.message}${extraMsg}`, false);
        } else {
          showBanner(saveRes.message, true);
        }
        await renderVoiceLibrary();
      },
      onError: (thaiMessage) => {
        setIdleUI();
        showBanner(thaiMessage, true);
      }
    });

    if (startRes.ok) {
      setRecordingUI();
      showBanner(startRes.message, false);
    } else {
      setIdleUI();
    }
  });

  btnStopRecord.addEventListener('click', () => {
    stopVoiceRecording();
  });

  btnAbortRecord.addEventListener('click', () => {
    cancelVoiceRecording();
    setIdleUI();
    showBanner('ยกเลิกการอัดเสียงและปิดไมโครโฟนเรียบร้อยแล้วครับ');
  });

  renderVoiceLibrary();

  const recorderCard = createEl(
    'section',
    {
      className: 'card card--highlight',
      attrs: { 'aria-labelledby': 'wisdom-main-heading' }
    },
    [
      createEl('span', { className: 'badge', text: 'เก็บเสียงไว้ในเครื่องเท่านั้น • ปลอดภัย 100% จากการส่งออก' }),
      createEl('h2', {
        id: 'wisdom-main-heading',
        className: 'section-title',
        text: 'มุมบันทึกเสียงภูมิปัญญา'
      }),
      createEl('p', {
        className: 'body-text',
        text: 'ฝากเสียงเล่าเรื่องราววันวาน สูตรอาหาร หรือข้อคิดดีๆ เก็บไว้เปิดให้ลูกหลานฟังได้ทุกเมื่อ โดยไฟล์เสียงอยู่เฉพาะในเครื่องของท่านเท่านั้นครับ'
      }),
      createEl('div', { className: 'wisdom-cover-grid' }, featuredCovers),
      createEl('p', { className: 'field-label', text: '1. แตะเลือกหัวข้อชวนคุย:' }),
      createEl('div', { className: 'choice-grid' }, topicButtons),
      createEl('div', { className: 'reflection-box' }, [topicPromptText]),
      createEl('div', { className: 'field-group' }, [
        createEl('label', {
          className: 'field-label',
          text: '2. ตั้งชื่อเรื่องสั้นๆ (ไม่บังคับ — ห้ามใส่ข้อมูลส่วนตัวหรือเบอร์โทร):',
          attrs: { for: 'wisdom-title-input' }
        }),
        titleInput
      ]),
      createEl('div', { className: 'btn-group' }, [btnPrepareRecord]),
      micConsentBox,
      recordingPanel,
      feedbackBanner
    ]
  );

  const libraryCard = createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'wisdom-library-heading' }
    },
    [
      libraryCountBadge,
      createEl('h3', {
        id: 'wisdom-library-heading',
        className: 'section-title',
        text: 'คลังเสียงที่บันทึกไว้ในเครื่องนี้'
      }),
      libraryListContainer
    ]
  );

  container.appendChild(recorderCard);
  container.appendChild(libraryCard);

  return container;
}