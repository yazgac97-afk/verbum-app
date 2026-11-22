import JSZip from 'jszip';
import { uid } from '../core/util.js';

// Document ingestion → { meta, sections:[{title, page?, text}] } → chunks with chapter + page refs.
// Supports EPUB, PDF (text layer), DOCX, TXT, Markdown. Everything is processed on-device.

export async function importFile(file, onProgress = () => {}) {
  const name = file.name || 'document';
  let ext = name.includes('.') ? name.split('.').pop().toLowerCase() : '';
  if (!['epub', 'pdf', 'docx', 'txt', 'md', 'markdown', 'text'].includes(ext)) ext = await sniff(file); // Android content:// names may lack an extension
  let doc;
  if (ext === 'epub') doc = await readEpub(file, onProgress);
  else if (ext === 'pdf') doc = await readPdf(file, onProgress);
  else if (ext === 'docx') doc = await readDocx(file);
  else if (['txt', 'md', 'markdown', 'text'].includes(ext)) doc = readText(await file.text(), name);
  else throw new Error('Unsupported file type: .' + ext);
  doc.meta.fileName = name;
  doc.meta.format = ext;
  return finalize(doc);
}

async function sniff(file) {
  const head = new Uint8Array(await file.slice(0, 4096).arrayBuffer());
  const ascii = String.fromCharCode(...head.slice(0, 2048));
  if (ascii.startsWith('%PDF')) return 'pdf';
  if (head[0] === 0x50 && head[1] === 0x4b) return ascii.includes('mimetypeapplication/epub') ? 'epub' : ascii.includes('word/') || ascii.includes('[Content_Types].xml') ? 'docx' : 'epub';
  return 'txt';
}
const toBuf = async (f) => (f && typeof f.arrayBuffer === 'function' ? new Uint8Array(await f.arrayBuffer()) : f);
const clean = (s) => s.replace(/­/g, '').replace(/[ \t]+/g, ' ').replace(/\n{3,}/g, '\n\n').trim();

// ── EPUB ──
export async function readEpub(file, onProgress) {
  const zip = await JSZip.loadAsync(await toBuf(file));
  const container = await zip.file('META-INF/container.xml').async('string');
  const opfPath = container.match(/full-path="([^"]+)"/)[1];
  const base = opfPath.includes('/') ? opfPath.slice(0, opfPath.lastIndexOf('/') + 1) : '';
  const opf = await zip.file(opfPath).async('string');
  const parser = new DOMParser();
  const od = parser.parseFromString(opf, 'application/xml');
  const meta = {
    title: od.getElementsByTagName('dc:title')[0]?.textContent?.trim() || '',
    author: Array.from(od.getElementsByTagName('dc:creator')).map((e) => e.textContent.trim()).join(', '),
  };
  const manifest = {};
  Array.from(od.getElementsByTagName('item')).forEach((it) => { manifest[it.getAttribute('id')] = it.getAttribute('href'); });
  const spine = Array.from(od.getElementsByTagName('itemref')).map((r) => manifest[r.getAttribute('idref')]).filter(Boolean);
  const sections = [];
  for (let i = 0; i < spine.length; i++) {
    const path = normPath(base + decodeURIComponent(spine[i].split('#')[0]));
    const f = zip.file(path);
    if (!f) continue;
    const html = await f.async('string');
    const d = parser.parseFromString(html, 'text/html');
    d.querySelectorAll('script,style').forEach((e) => e.remove());
    const heading = d.querySelector('h1,h2,h3')?.textContent?.replace(/\s+/g, ' ').trim() || '';
    const blocks = [];
    d.body && d.body.querySelectorAll('h1,h2,h3,h4,p,li,blockquote,pre,div').forEach((el) => {
      if (el.querySelector('p,div,li,h1,h2,h3,h4,blockquote')) return;
      const t = el.textContent.replace(/\s+/g, ' ').trim();
      if (t) blocks.push(/^H[1-4]$/.test(el.tagName) ? '## ' + t : t);
    });
    const text = clean(blocks.join('\n'));
    if (text.length > 20) sections.push({ title: heading, text });
    onProgress((i + 1) / spine.length);
  }
  return { meta, sections: splitPrintedPages(sections) };
}
function normPath(p) {
  const out = [];
  p.split('/').forEach((s) => { if (s === '..') out.pop(); else if (s !== '.') out.push(s); });
  return out.join('/');
}

// Some EPUBs are converted from print PDFs and keep running headers such as
// "01 (001-042B) part one 8/14/03 9:16 AM Page 9". Use them to recover printed page numbers.
function splitPrintedPages(sections) {
  const strict = /(?:\d{2,3} \([^)\n]{3,24}\)[^\n]{0,40}?)?\d{1,2}\/\d{1,2}\/\d{2,4}\s+\d{1,2}:\d{2}\s*[AP]M\s+Page (\d{1,4}|[ivxlc]{1,7})\b/g; // print running headers
  const loose = /(?:^|\n)[^\n]{0,80}?\bPage (\d{1,4})\b[^\n]{0,4}(?=\n|$)/g;
  // Remove e-book boilerplate and running headers (short lines repeated throughout the book).
  sections = sections.map((s) => ({ ...s, text: s.text.replace(/Copyright \d{4} by [^.\n]{2,60}\.\s*Click Here for Terms of Use\.?/g, ' ') }));
  const freq = new Map();
  sections.forEach((s) => s.text.split('\n').forEach((l) => { const k = l.trim(); if (k && k.length < 60) freq.set(k, (freq.get(k) || 0) + 1); }));
  const running = new Set([...freq].filter(([k, n]) => n >= 15 && !/^(##|T(?:e)?echnique)/.test(k) && !/^\d+$/.test(k)).map(([k]) => k));
  if (running.size) sections = sections.map((s) => ({ ...s, text: s.text.split('\n').filter((l) => !running.has(l.trim())).join('\n') }));
  const all = sections.map((s) => s.text).join('\n');
  const re = (all.match(strict) || []).length >= 3 ? strict : loose;
  const out = [];
  for (const s of sections) {
    re.lastIndex = 0;
    const marks = [...s.text.matchAll(re)];
    if (marks.length < 3) { out.push(s); continue; }
    let last = 0, page = null;
    for (const m of marks) {
      const piece = s.text.slice(last, m.index);
      if (piece.trim()) out.push({ title: s.title, page, text: piece.trim() });
      page = /^\d+$/.test(m[1]) ? Number(m[1]) : m[1];
      last = m.index + m[0].length;
      // Drop a bare printed page number that immediately follows the header.
      const after = s.text.slice(last).match(/^\s*\n?\s*(\d{1,4})\s*(?=\n)/);
      if (after && Number(after[1]) === page) last += after[0].length;
    }
    const tail = s.text.slice(last);
    if (tail.trim()) out.push({ title: s.title, page, text: tail.trim() });
  }
  return out;
}

// ── PDF (pdf.js text layer; scanned PDFs without a text layer are reported, not guessed) ──
export async function readPdf(file, onProgress) {
  const pdfjs = await import('pdfjs-dist/build/pdf.mjs');
  if (!pdfjs.GlobalWorkerOptions.workerSrc && globalThis.__PDF_WORKER_URL__) pdfjs.GlobalWorkerOptions.workerSrc = globalThis.__PDF_WORKER_URL__;
  const buf = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: buf }).promise;
  const info = await pdf.getMetadata().catch(() => ({}));
  const sections = [];
  let textChars = 0;
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    let lastY = null, line = '', lines = [];
    for (const it of tc.items) {
      const y = it.transform ? it.transform[5] : 0;
      if (lastY !== null && Math.abs(y - lastY) > 2) { lines.push(line); line = ''; }
      line += it.str + (it.hasEOL ? '\n' : '');
      lastY = y;
    }
    lines.push(line);
    const text = clean(lines.join('\n'));
    textChars += text.length;
    if (text) sections.push({ title: '', page: p, text });
    onProgress(p / pdf.numPages);
  }
  const meta = { title: info?.info?.Title || '', author: info?.info?.Author || '', pages: pdf.numPages };
  if (textChars < pdf.numPages * 40) meta.warning = 'scanned';
  return { meta, sections };
}

// ── DOCX ──
export async function readDocx(file) {
  const zip = await JSZip.loadAsync(await toBuf(file));
  const xml = await zip.file('word/document.xml').async('string');
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main';
  const paras = Array.from(d.getElementsByTagNameNS(W, 'p')).map((p) => {
    const style = p.getElementsByTagNameNS(W, 'pStyle')[0]?.getAttributeNS(W, 'val') || '';
    const t = Array.from(p.getElementsByTagNameNS(W, 't')).map((x) => x.textContent).join('');
    return /^Heading|^Ba[sş]l/i.test(style) && t ? '## ' + t : t;
  }).filter(Boolean);
  return readText(paras.join('\n'), file.name);
}

// ── TXT / MD ──
export function readText(text, name) {
  const sections = [];
  let cur = { title: '', text: '' };
  for (const line of text.split(/\r?\n/)) {
    const h = line.match(/^#{1,3}\s+(.*)/);
    if (h) { if (cur.text.trim()) sections.push(cur); cur = { title: h[1].trim(), text: '' }; }
    else cur.text += line + '\n';
  }
  if (cur.text.trim()) sections.push(cur);
  return { meta: { title: (name || '').replace(/\.[^.]+$/, '') }, sections: sections.map((s) => ({ ...s, text: clean(s.text) })) };
}

// Chapters: carry the last seen heading forward; chunks of ~900 chars on paragraph boundaries.
function finalize(doc) {
  const bookId = uid('book');
  const chunks = [];
  let chapter = '';
  let idx = 0;
  const chapters = [];
  for (const s of doc.sections) {
    const lines = s.text.split('\n');
    let buf = '';
    const flush = () => {
      const t = buf.trim();
      if (t.length > 30) chunks.push({ id: `${bookId}:${idx}`, book: bookId, i: idx++, chapter, page: s.page ?? null, text: t });
      buf = '';
    };
    for (const ln of lines) {
      const h = ln.match(/^## (.*)/);
      const star = ln.match(/^✰\s*(\d+)\s+(.*)/); // Lowndes-style chapter starts
      if (h || star) {
        flush();
        chapter = (h ? h[1] : `${star[1]}. ${star[2]}`).slice(0, 140);
        if (!chapters.length || chapters.at(-1).title !== chapter) chapters.push({ title: chapter, page: s.page ?? null, firstChunk: idx });
        continue;
      }
      if (buf.length + ln.length > 900) flush();
      buf += ln + '\n';
    }
    flush();
  }
  const meta = { ...doc.meta, id: bookId, importedAt: new Date().toISOString(), chunkCount: chunks.length, chapters, hasPages: chunks.some((c) => c.page != null) };
  return { meta, chunks };
}
