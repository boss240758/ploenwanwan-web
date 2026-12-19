/**
 * Pure DOM API Helper
 * บังคับสร้างองค์ประกอบหน้าจอด้วย createElement และ textContent เท่านั้น
 * ห้ามใช้ innerHTML, outerHTML, insertAdjacentHTML, document.write หรือ inline event เด็ดขาด
 */
import { isSafeExternalUrl } from './validators.js';

const SVG_NS = 'http://www.w3.org/2000/svg';

const ALLOWED_HTML_TAGS = new Set([
  'a', 'article', 'aside', 'audio', 'button', 'canvas', 'dd', 'div', 'dl', 'dt',
  'fieldset', 'figcaption', 'figure', 'footer', 'form', 'h1', 'h2', 'h3', 'h4',
  'header', 'hr', 'img', 'input', 'label', 'legend', 'li', 'main', 'nav',
  'ol', 'p', 'section', 'select', 'option', 'small', 'span', 'strong', 'ul'
]);

const ALLOWED_SVG_TAGS = new Set([
  'svg', 'g', 'path', 'circle', 'rect', 'line', 'polyline', 'polygon', 'title'
]);

const FORBIDDEN_ATTRS = new Set(['style', 'srcdoc', 'formaction']);

/**
 * ตรวจสอบว่าชื่อ Attribute ปลอดภัยหรือไม่ (ห้าม on* และห้าม style)
 * @param {string} name
 * @returns {boolean}
 */
function isSafeAttributeName(name) {
  const normalized = String(name).toLowerCase().trim();
  if (!normalized || normalized.startsWith('on') || FORBIDDEN_ATTRS.has(normalized)) {
    return false;
  }
  return /^[a-z0-9:-]+$/.test(normalized);
}

/**
 * ตรวจสอบความปลอดภัยของ URL สำหรับ href/src
 * @param {string} attrName
 * @param {string} value
 * @returns {boolean}
 */
function isSafeUrlAttribute(attrName, value) {
  const trimmed = String(value).trim();
  if (trimmed === '') {
    return false;
  }

  // อนุญาตเส้นทางภายในโดเมนตัวเอง (relative path ที่ไม่ได้ขึ้นต้นด้วย //)
  if (trimmed.startsWith('/') && !trimmed.startsWith('//')) {
    return true;
  }

  // อนุญาต anchor ภายในหน้าเดียวกัน เช่น #main-content
  if (attrName === 'href' && trimmed.startsWith('#')) {
    return /^#[a-zA-Z0-9_-]+$/.test(trimmed);
  }

  // อนุญาตเฉพาะโปรโตคอล https สำหรับลิงก์ภายนอก
  if (attrName === 'href') {
    return isSafeExternalUrl(trimmed);
  }

  // สำหรับรูปภาพที่สร้างจาก Canvas หรือ Blob ในเครื่อง
  if (attrName === 'src' && (trimmed.startsWith('data:image/png;base64,') || trimmed.startsWith('blob:'))) {
    return true;
  }

  return false;
}

/**
 * สร้าง HTML Element อย่างปลอดภัย
 * @param {string} tag
 * @param {{ className?: string, id?: string, text?: string, attrs?: Record<string, string | boolean>, dataset?: Record<string, string>, events?: Record<string, EventListener> }} [options]
 * @param {Array<Node | string | null | undefined>} [children]
 * @returns {HTMLElement}
 */
export function createEl(tag, options = {}, children = []) {
  const normalizedTag = String(tag).toLowerCase();
  if (!ALLOWED_HTML_TAGS.has(normalizedTag)) {
    throw new Error(`ไม่อนุญาตให้สร้างแท็ก HTML: ${normalizedTag}`);
  }

  const el = document.createElement(normalizedTag);

  if (options.className) {
    el.className = String(options.className);
  }

  if (options.id) {
    el.id = String(options.id);
  }

  if (options.text !== undefined && options.text !== null) {
    el.textContent = String(options.text);
  }

  if (options.attrs && typeof options.attrs === 'object') {
    for (const [rawKey, rawVal] of Object.entries(options.attrs)) {
      const key = rawKey.toLowerCase();
      if (!isSafeAttributeName(key)) {
        throw new Error(`ไม่อนุญาตให้กำหนด Attribute: ${rawKey}`);
      }

      if (rawVal === false || rawVal === null || rawVal === undefined) {
        continue;
      }

      if (rawVal === true) {
        el.setAttribute(key, '');
        continue;
      }

      const strVal = String(rawVal);
      if ((key === 'href' || key === 'src') && !isSafeUrlAttribute(key, strVal)) {
        throw new Error(`ค่า URL ใน Attribute ${key} ไม่ผ่านเกณฑ์ความปลอดภัย`);
      }

      el.setAttribute(key, strVal);
    }

    // ป้องกัน Tabnabbing อัตโนมัติเมื่อเปิดแท็บใหม่
    if (normalizedTag === 'a' && el.getAttribute('target') === '_blank') {
      el.setAttribute('rel', 'noopener noreferrer');
    }
  }

  if (options.dataset && typeof options.dataset === 'object') {
    for (const [dataKey, dataVal] of Object.entries(options.dataset)) {
      el.dataset[dataKey] = String(dataVal);
    }
  }

  if (options.events && typeof options.events === 'object') {
    for (const [eventName, handler] of Object.entries(options.events)) {
      if (typeof handler === 'function') {
        el.addEventListener(eventName, handler);
      }
    }
  }

  for (const child of children) {
    if (child === null || child === undefined || child === false) {
      continue;
    }
    if (typeof child === 'string' || typeof child === 'number') {
      el.appendChild(document.createTextNode(String(child)));
    } else if (child instanceof Node) {
      el.appendChild(child);
    }
  }

  return el;
}

/**
 * สร้าง SVG Element อย่างปลอดภัยด้วย createElementNS (ไม่ใช้ innerHTML)
 * @param {string} tag
 * @param {Record<string, string>} [attrs]
 * @param {Array<Node>} [children]
 * @returns {SVGElement}
 */
export function createSvgEl(tag, attrs = {}, children = []) {
  const normalizedTag = String(tag).toLowerCase();
  if (!ALLOWED_SVG_TAGS.has(normalizedTag)) {
    throw new Error(`ไม่อนุญาตให้สร้างแท็ก SVG: ${normalizedTag}`);
  }

  const el = document.createElementNS(SVG_NS, normalizedTag);

  for (const [key, val] of Object.entries(attrs)) {
    if (!isSafeAttributeName(key)) {
      throw new Error(`ไม่อนุญาตให้กำหนด SVG Attribute: ${key}`);
    }
    el.setAttribute(key, String(val));
  }

  for (const child of children) {
    if (child instanceof Node) {
      el.appendChild(child);
    }
  }

  return el;
}

/**
 * ล้างเนื้อหาภายใน Element อย่างปลอดภัยโดยไม่ใช้ innerHTML
 * @param {Element} node
 */
export function clearEl(node) {
  if (node && typeof node.replaceChildren === 'function') {
    node.replaceChildren();
  }
}

/**
 * กำหนดข้อความอย่างปลอดภัยด้วย textContent
 * @param {Node} node
 * @param {unknown} text
 */
export function setText(node, text) {
  if (node) {
    node.textContent = text === null || text === undefined ? '' : String(text);
  }
}
