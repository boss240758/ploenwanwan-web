/**
 * มุมที่ 3: ลับสมองวิถีไทย (Gentle Brain Games — ไม่จับเวลา ไม่มีคำว่าแพ้)
 * - รองรับ 2 หมวด: ทายสุภาษิตคำพังเพย (6 ข้อ) และ ทายลวดลายศิลป์ไทย (5 ข้อ)
 * - ใช้การ์ดภาพเลือกหมวดและกรอบไม้สักแสดงภาพลายไทยความละเอียดสูง ด้วย Pure DOM API
 */
import { clearEl, createEl, setText } from '../security/dom.js';
import { PATTERN_QUESTIONS, PROVERB_QUESTIONS } from '../data/m2-content.js';
import { speakThai, stopSpeaking } from '../services/speech.js';
import { playGentleChime, playSoftEncourageTone } from '../services/audio.js';

/**
 * สร้างหน้าจอมุมลับสมองวิถีไทย
 * @param {{ getSpeechRate: () => number, announce: (msg: string) => void }} context
 * @returns {HTMLElement}
 */
export function createGameView(context) {
  let activeMode = 'proverbs';
  let questionIndex = 0;
  let solvedIds = new Set();
  let currentSolved = false;

  const container = createEl('div', { className: 'view-game' });

  const scoreBadge = createEl('span', { id: 'game-score-badge', className: 'badge' });
  const questionCounter = createEl('p', { className: 'sub-title' });
  const questionTitle = createEl('h3', { id: 'game-question-heading', className: 'section-title' });

  const firstPattern = PATTERN_QUESTIONS[0];
  const motifImg = createEl('img', {
    id: 'game-motif-image',
    attrs: {
      src: firstPattern.imageSrc,
      alt: firstPattern.imageAlt,
      width: '560',
      height: '560',
      decoding: 'async'
    }
  });

  const motifWrap = createEl(
    'div',
    { className: 'quiz-visual-box', attrs: { hidden: true } },
    [createEl('figure', { className: 'quiz-visual-frame' }, [motifImg])]
  );

  const choicesContainer = createEl('div', { className: 'choice-list' });
  const feedbackBox = createEl('div', {
    id: 'game-feedback-box',
    className: 'status-banner',
    attrs: { hidden: true }
  });

  const btnReadQuestion = createEl('button', {
    id: 'btn-game-read',
    className: 'btn btn-outline',
    text: 'อ่านคำถามให้ฟัง',
    attrs: { type: 'button' }
  });

  const btnNextQuestion = createEl('button', {
    id: 'btn-game-next',
    className: 'btn btn-primary',
    text: 'ไปข้อถัดไป',
    attrs: { type: 'button' }
  });

  const btnRestartRound = createEl('button', {
    id: 'btn-game-restart',
    className: 'btn btn-secondary',
    text: 'เริ่มเล่นหมวดนี้ใหม่',
    attrs: { type: 'button', hidden: true }
  });

  const btnModeProverbs = createEl(
    'button',
    {
      id: 'btn-mode-proverbs',
      className: 'quiz-card-btn choice-btn choice-btn--center',
      attrs: { type: 'button', 'aria-pressed': 'true' }
    },
    [
      createEl('img', {
        attrs: {
          src: '/assets/images/art-rodnam.png',
          alt: '',
          width: '300',
          height: '300',
          decoding: 'async'
        }
      }),
      createEl('span', { text: 'ทายสุภาษิตคำพังเพย' })
    ]
  );

  const btnModePatterns = createEl(
    'button',
    {
      id: 'btn-mode-patterns',
      className: 'quiz-card-btn choice-btn choice-btn--center',
      attrs: { type: 'button', 'aria-pressed': 'false' }
    },
    [
      createEl('img', {
        attrs: {
          src: '/assets/images/game-prachamyam.png',
          alt: '',
          width: '300',
          height: '300',
          decoding: 'async'
        }
      }),
      createEl('span', { text: 'ทายลวดลายศิลป์ไทย' })
    ]
  );

  function getQuestionList() {
    return activeMode === 'patterns' ? PATTERN_QUESTIONS : PROVERB_QUESTIONS;
  }

  function updateScoreText() {
    const list = getQuestionList();
    setText(
      scoreBadge,
      `ตอบสำเร็จแล้ว ${solvedIds.size} จาก ${list.length} ข้อ • ไม่จับเวลา เล่นสบายๆ ครับ`
    );
  }

  function showFeedback(text, isEncourage = false) {
    setText(feedbackBox, text);
    feedbackBox.className = isEncourage ? 'status-banner status-banner--warn' : 'status-banner';
    feedbackBox.hidden = !text;
  }

  function renderQuestion() {
    stopSpeaking();
    const list = getQuestionList();
    const item = list[questionIndex] || list[0];
    currentSolved = solvedIds.has(item.id);

    updateScoreText();
    const modeLabel = activeMode === 'patterns' ? 'ทายลวดลายศิลป์ไทย' : 'ทายสุภาษิตคำพังเพย';
    setText(questionCounter, `${modeLabel} • ข้อที่ ${questionIndex + 1} จาก ${list.length}`);
    setText(questionTitle, item.prompt);

    if (activeMode === 'patterns' && item.imageSrc) {
      motifWrap.hidden = false;
      motifImg.setAttribute('src', item.imageSrc);
      motifImg.setAttribute('alt', item.imageAlt || `ภาพลวดลายไทยสำหรับคำถามข้อที่ ${questionIndex + 1}`);
    } else {
      motifWrap.hidden = true;
    }

    clearEl(choicesContainer);
    if (currentSolved) {
      showFeedback(`เก่งมากครับ ข้อนี้ตอบเรียบร้อยแล้ว — ${item.explanation}`, false);
    } else {
      showFeedback('');
    }

    const isLastQuestion = questionIndex === list.length - 1;
    btnRestartRound.hidden = !(solvedIds.size === list.length || isLastQuestion);

    item.choices.forEach((choiceText, choiceIdx) => {
      const choiceBtn = createEl('button', {
        className:
          currentSolved && choiceIdx === item.correctIndex
            ? 'choice-btn game-choice-btn game-choice-btn--correct'
            : 'choice-btn game-choice-btn',
        text: `${choiceIdx + 1}. ${choiceText}`,
        attrs: {
          type: 'button',
          'aria-pressed': currentSolved && choiceIdx === item.correctIndex ? 'true' : 'false'
        }
      });

      choiceBtn.addEventListener('click', () => {
        if (choiceIdx === item.correctIndex) {
          solvedIds.add(item.id);
          currentSolved = true;
          playGentleChime();
          choiceBtn.className = 'choice-btn game-choice-btn game-choice-btn--correct';
          choiceBtn.setAttribute('aria-pressed', 'true');
          updateScoreText();

          const allDone = solvedIds.size === list.length;
          const praise = allDone
            ? `ยอดเยี่ยมมากครับ ท่านตอบครบทุกข้อในหมวดนี้แล้ว — ${item.explanation}`
            : `ถูกต้องครับ เยี่ยมมากเลย! ${item.explanation}`;
          showFeedback(praise, false);
          btnRestartRound.hidden = !allDone && !isLastQuestion;
          context.announce(`ถูกต้องครับ ${item.explanation}`);
        } else {
          playSoftEncourageTone();
          choiceBtn.className = 'choice-btn game-choice-btn game-choice-btn--tried';
          const gentleMsg = `เกือบถูกแล้วครับ ลองดูอีกตัวเลือกนะครับ คำใบ้: ${item.hint}`;
          showFeedback(gentleMsg, true);
          context.announce(gentleMsg);
        }
      });

      choicesContainer.appendChild(choiceBtn);
    });
  }

  function switchMode(nextMode) {
    activeMode = nextMode;
    questionIndex = 0;
    solvedIds = new Set();
    btnModeProverbs.setAttribute('aria-pressed', nextMode === 'proverbs' ? 'true' : 'false');
    btnModePatterns.setAttribute('aria-pressed', nextMode === 'patterns' ? 'true' : 'false');
    renderQuestion();
    context.announce(
      nextMode === 'patterns' ? 'เปลี่ยนเป็นเกมทายลวดลายศิลป์ไทยแล้วครับ' : 'เปลี่ยนเป็นเกมทายสุภาษิตคำพังเพยแล้วครับ'
    );
  }

  btnModeProverbs.addEventListener('click', () => switchMode('proverbs'));
  btnModePatterns.addEventListener('click', () => switchMode('patterns'));

  btnReadQuestion.addEventListener('click', () => {
    const list = getQuestionList();
    const item = list[questionIndex] || list[0];
    const spoken = `${item.prompt} ตัวเลือกที่หนึ่ง ${item.choices[0]} ตัวเลือกที่สอง ${item.choices[1]} ตัวเลือกที่สาม ${item.choices[2]}`;
    const result = speakThai(spoken, {
      rate: context.getSpeechRate(),
      onError: (thaiMsg) => showFeedback(thaiMsg, true)
    });
    if (!result.ok) {
      showFeedback(result.message, true);
    }
  });

  btnNextQuestion.addEventListener('click', () => {
    const list = getQuestionList();
    questionIndex = (questionIndex + 1) % list.length;
    renderQuestion();
    context.announce(`ข้อที่ ${questionIndex + 1}`);
  });

  btnRestartRound.addEventListener('click', () => {
    questionIndex = 0;
    solvedIds = new Set();
    renderQuestion();
    showFeedback('เริ่มรอบใหม่เรียบร้อยครับ ขอให้สนุกกับการลับสมองนะครับ', false);
    context.announce('เริ่มเล่นรอบใหม่แล้วครับ');
  });

  renderQuestion();

  const headerCard = createEl(
    'section',
    {
      className: 'card card--highlight',
      attrs: { 'aria-labelledby': 'game-main-heading' }
    },
    [
      scoreBadge,
      createEl('h2', {
        id: 'game-main-heading',
        className: 'section-title',
        text: 'มุมลับสมองวิถีไทย'
      }),
      createEl('p', {
        className: 'body-text',
        text: 'บริหารความจำอย่างผ่อนคลายด้วยการแตะเลือกคำตอบ ไม่มีจับเวลา ไม่มีคะแนนติดลบครับ'
      }),
      createEl(
        'div',
        { className: 'quiz-card-grid', attrs: { role: 'group', 'aria-label': 'เลือกหมวดเกมลับสมอง' } },
        [btnModeProverbs, btnModePatterns]
      )
    ]
  );

  const quizCard = createEl(
    'section',
    {
      className: 'card',
      attrs: { 'aria-labelledby': 'game-question-heading' }
    },
    [
      questionCounter,
      questionTitle,
      motifWrap,
      choicesContainer,
      feedbackBox,
      createEl('div', { className: 'btn-group' }, [btnReadQuestion, btnNextQuestion, btnRestartRound])
    ]
  );

  container.appendChild(headerCard);
  container.appendChild(quizCard);

  return container;
}