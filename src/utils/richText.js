/**
 * Text written in the CMS is stored as plain text with a few marks:
 * **bold**, ~~italic~~, __underline__, "- " bullets and "1. " numbers. No HTML
 * is ever stored or shown, so nothing pasted in the CMS can run on the page.
 */
const MARKS = { '**': 'b', '~~': 'i', __: 'u' };
const MARKED = /(\*\*|~~|__)(?=\S)([^\n]*?\S)\1/;
const hasWords = (text) => /[^\s*~_]/.test(text);

export const BULLET = /^\s*[-–•*]\s+/;
export const NUMBER = /^\s*\d{1,2}[.)]\s+/;

/** One line as nested pieces: a string, or { tag: 'b' | 'i' | 'u', parts }. */
export function parseMarks(text) {
  const parts = [];
  let rest = String(text ?? '');
  for (let m = MARKED.exec(rest); m; m = MARKED.exec(rest)) {
    const [whole, mark, inner] = m;
    if (hasWords(inner)) {
      if (m.index) parts.push(rest.slice(0, m.index));
      parts.push({ tag: MARKS[mark], parts: parseMarks(inner) });
      rest = rest.slice(m.index + whole.length);
    } else {
      // "______" is a blank to fill in, not underlined text.
      parts.push(rest.slice(0, m.index + whole.length));
      rest = rest.slice(m.index + whole.length);
    }
  }
  if (rest) parts.push(rest);
  return parts;
}

const flat = (parts) => parts.map((p) => (typeof p === 'string' ? p : flat(p.parts))).join('');
/** The words only, for places that cannot show formatting. */
export const plainText = (text) => String(text ?? '').split('\n').map((line) => flat(parseMarks(line))).join('\n');
export const hasMarks = (text) => MARKED.test(text);

/* ── Stored text -> what the CMS editor shows ── */

const escapeHtml = (text) => text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const marksToHtml = (parts) => parts.map((p) => (typeof p === 'string' ? escapeHtml(p) : `<${p.tag}>${marksToHtml(p.parts)}</${p.tag}>`)).join('');

export function toEditorHtml(text) {
  if (!text) return '';
  let html = '';
  let open = '';
  const switchTo = (tag, start) => {
    if (open === tag) return;
    if (open) html += `</${open}>`;
    if (tag) html += tag === 'ol' && start > 1 ? `<ol start="${start}">` : `<${tag}>`;
    open = tag;
  };
  for (const line of String(text).replace(/\r\n?/g, '\n').split('\n')) {
    const tag = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : '';
    switchTo(tag, parseInt(line, 10));
    const content = marksToHtml(parseMarks(tag ? line.replace(tag === 'ul' ? BULLET : NUMBER, '') : line)) || '<br>';
    html += tag ? `<li>${content}</li>` : `<div>${content}</div>`;
  }
  switchTo('');
  return html;
}

/* ── What the CMS editor holds -> stored text ── */

const BLOCKS = new Set(['DIV', 'P', 'LI', 'UL', 'OL', 'H1', 'H2', 'H3', 'H4', 'H5', 'H6', 'BLOCKQUOTE', 'SECTION', 'ARTICLE', 'HEADER', 'FOOTER', 'TABLE', 'TR', 'PRE']);
const IGNORED = new Set(['STYLE', 'SCRIPT', 'TITLE', 'META', 'LINK', 'TEMPLATE', 'NOSCRIPT']);

function formatOf(el, format) {
  const { fontWeight, fontStyle, textDecorationLine, textDecoration } = el.style || {};
  const next = { ...format };
  if (/^(B|STRONG|H[1-6])$/.test(el.tagName)) next.b = true;
  if (/^(I|EM)$/.test(el.tagName)) next.i = true;
  if (el.tagName === 'U') next.u = true;
  // Google Docs wraps everything in <b style="font-weight: normal">.
  if (fontWeight) next.b = fontWeight === 'bold' || fontWeight === 'bolder' || Number(fontWeight) >= 600;
  if (fontStyle) next.i = fontStyle === 'italic';
  if (/underline/.test(textDecorationLine || textDecoration || '')) next.u = true;
  return next;
}

function writeLine(runs) {
  const joined = [];
  for (const run of runs) {
    const last = joined.at(-1);
    if (last && last.b === run.b && last.i === run.i && last.u === run.u) last.text += run.text;
    else joined.push({ ...run });
  }
  return joined.map(({ text, b, i, u }) => {
    const marks = `${b ? '**' : ''}${i ? '~~' : ''}${u ? '__' : ''}`;
    if (!marks || !hasWords(text)) return text;
    // Marks hug the words, so spaces at the ends go outside.
    const [, before, words, after] = text.match(/^(\s*)([^]*?)(\s*)$/);
    return `${before}${marks}${words}${marks.match(/../g).reverse().join('')}${after}`;
  }).join('');
}

/** `pasted` text comes from other programs: spacing is theirs, not typed. */
export function fromEditor(root, { pasted = false } = {}) {
  const lines = [];
  let runs = [];
  let prefix = '';
  const flush = (force) => {
    const text = writeLine(runs).replace(/\s+$/, '');
    if (text.trim()) lines.push(prefix + (prefix || pasted ? text.trim() : text));
    else if (force) lines.push('');
    if (text.trim()) prefix = '';
    runs = [];
  };
  const walk = (node, format, inItem) => {
    let number = parseInt(node.getAttribute?.('start'), 10) || 1;
    for (const child of node.childNodes) {
      if (child.nodeType === 3) {
        const text = child.data.replace(/[\u00a0]/g, ' ').replace(/[\u200b\ufeff]/g, '');
        if (pasted || inItem) runs.push({ ...format, text: text.replace(/\s+/g, ' ') });
        else text.split('\n').forEach((part, i) => {
          if (i) flush(true);
          runs.push({ ...format, text: part });
        });
      } else if (child.nodeType === 1 && !IGNORED.has(child.tagName)) {
        const { tagName } = child;
        if (tagName === 'BR') {
          if (inItem) runs.push({ ...format, text: ' ' });
          else flush(true);
        } else if (BLOCKS.has(tagName)) {
          if (!(inItem && tagName !== 'LI')) flush(false);
          if (tagName === 'LI') {
            prefix = node.tagName === 'OL' ? `${number}. ` : '- ';
            number += 1;
          }
          walk(child, formatOf(child, format), inItem || tagName === 'LI');
          if (!(inItem && tagName !== 'LI')) flush(false);
          if (tagName === 'LI') prefix = '';
          // Paragraphs from Word or an email keep the gap between them.
          if (pasted && !inItem && /^(P|H[1-6]|UL|OL)$/.test(tagName) && lines.at(-1)) lines.push('');
        } else walk(child, formatOf(child, format), inItem);
      }
    }
  };
  walk(root, { b: false, i: false, u: false }, false);
  flush(false);
  const text = lines.join('\n');
  return pasted ? text.replace(/\n{3,}/g, '\n\n').trim() : text.replace(/\n+$/, '');
}
