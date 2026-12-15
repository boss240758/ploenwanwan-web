/**
 * เซิร์ฟเวอร์ทดสอบในเครื่อง (Local Security-Headers Dev Server)
 * - ผูกเฉพาะ 127.0.0.1 (ไม่เปิดรับจากเครือข่ายภายนอก)
 * - อ่าน Security Headers จาก public/_headers โดยตรง เพื่อให้ทดสอบ Strict CSP + Trusted Types ได้เหมือนขึ้น Cloudflare Pages จริง
 * - ป้องกัน Path Traversal และไม่เปิดเผยรายละเอียดระบบในข้อความ Error
 */
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';

const HOST = '127.0.0.1';
const PORT = Number(process.env.PORT) || 4173;
const PUBLIC_DIR = path.resolve('public');
const HEADERS_FILE = path.join(PUBLIC_DIR, '_headers');

const MIME_TYPES = Object.freeze({
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8'
});

/**
 * แปลงไฟล์ public/_headers รูปแบบ Cloudflare Pages เป็นกฎสำหรับทดสอบในเครื่อง
 * @returns {Array<{ pattern: string, headers: Array<[string, string]> }>}
 */
function parseHeadersFile() {
  if (!fs.existsSync(HEADERS_FILE)) {
    return [];
  }

  const lines = fs.readFileSync(HEADERS_FILE, 'utf8').split(/\r?\n/);
  const rules = [];
  let activeRule = null;

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed.startsWith('#')) {
      continue;
    }

    if (!rawLine.startsWith(' ') && !rawLine.startsWith('\t')) {
      activeRule = { pattern: trimmed, headers: [] };
      rules.push(activeRule);
      continue;
    }

    if (activeRule) {
      const colonIdx = trimmed.indexOf(':');
      if (colonIdx > 0) {
        const key = trimmed.slice(0, colonIdx).trim();
        let value = trimmed.slice(colonIdx + 1).trim();

        // บน http://127.0.0.1 ปิดเฉพาะ upgrade-insecure-requests เพื่อไม่ให้เบราว์เซอร์บังคับเปลี่ยนเป็น https://127.0.0.1
        if (key.toLowerCase() === 'content-security-policy') {
          value = value.replace(/;\s*upgrade-insecure-requests/gi, '').replace(/upgrade-insecure-requests;\s*/gi, '');
        }
        activeRule.headers.push([key, value]);
      }
    }
  }

  return rules;
}

function matchesRule(pathname, pattern) {
  if (pattern === '/*') {
    return true;
  }
  if (pattern.endsWith('/*')) {
    const prefix = pattern.slice(0, -1);
    return pathname.startsWith(prefix);
  }
  return pathname === pattern;
}

const headerRules = parseHeadersFile();

const server = http.createServer((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.writeHead(405, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Method Not Allowed');
    return;
  }

  let parsedUrl;
  try {
    parsedUrl = new URL(req.url || '/', `http://${HOST}:${PORT}`);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  let decodedPath;
  try {
    decodedPath = decodeURIComponent(parsedUrl.pathname);
  } catch {
    res.writeHead(400, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Bad Request');
    return;
  }

  if (decodedPath.includes('\0') || decodedPath === '/_headers') {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  const relativePath = decodedPath === '/' ? 'index.html' : decodedPath.replace(/^\/+/, '');
  const resolvedPath = path.resolve(PUBLIC_DIR, relativePath);

  // ป้องกัน Path Traversal ออกนอกโฟลเดอร์ public/
  if (!resolvedPath.startsWith(PUBLIC_DIR + path.sep) && resolvedPath !== PUBLIC_DIR) {
    res.writeHead(403, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Forbidden');
    return;
  }

  // ใช้ Security Headers จาก public/_headers ทุกการตอบกลับ
  for (const rule of headerRules) {
    if (matchesRule(decodedPath, rule.pattern)) {
      for (const [key, value] of rule.headers) {
        res.setHeader(key, value);
      }
    }
  }

  fs.stat(resolvedPath, (statErr, stats) => {
    if (statErr || !stats.isFile()) {
      res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8' });
      res.end('Not Found');
      return;
    }

    const ext = path.extname(resolvedPath).toLowerCase();
    const contentType = MIME_TYPES[ext] || 'application/octet-stream';
    res.writeHead(200, { 'Content-Type': contentType });

    if (req.method === 'HEAD') {
      res.end();
      return;
    }

    const stream = fs.createReadStream(resolvedPath);
    stream.on('error', () => {
      if (!res.headersSent) {
        res.writeHead(500, { 'Content-Type': 'text/plain; charset=utf-8' });
      }
      res.end('Internal Server Error');
    });
    stream.pipe(res);
  });
});

server.listen(PORT, HOST, () => {
  console.log(`เพลินวันวาน Dev Server พร้อมใช้งานแล้วที่: http://${HOST}:${PORT}`);
  console.log('เปิดใช้ Security Headers จาก public/_headers เรียบร้อย (กด Ctrl+C เพื่อหยุดเซิร์ฟเวอร์)');
});
