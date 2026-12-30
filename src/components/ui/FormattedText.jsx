import InlineText from './InlineText';
import { BULLET, NUMBER, plainText } from '../../utils/richText';
import './FormattedText.css';

const ENDS_SENTENCE = /[.!?:;…"”')]$/;

/**
 * Text pasted from an email or a document often has a line break every 60-100
 * characters, in the middle of sentences. Those breaks belong to the page it
 * came from, so the lines are joined back together.
 */
function isHardWrapped(lines) {
  const wrapped = lines.slice(0, -1).map(plainText);
  return wrapped.length > 0
    && wrapped.every((l) => l.length >= 45 && l.length <= 110)
    && wrapped.some((l) => !ENDS_SENTENCE.test(l));
}

/** Split typed text into paragraphs, bullet lists and numbered lists. */
function parseText(text) {
  const blocks = [];
  for (const chunk of String(text ?? '').replace(/\r\n?/g, '\n').split(/\n\s*\n/)) {
    let run = [];
    const flush = () => {
      if (!run.length) return;
      if (isHardWrapped(run)) blocks.push({ type: 'p', lines: [run.join(' ')] });
      // Long lines are paragraphs typed with a single Enter; short ones
      // (an address, a verse) are deliberate line breaks.
      else if (run.some((l) => l.length > 110)) run.forEach((l) => blocks.push({ type: 'p', lines: [l] }));
      else blocks.push({ type: 'p', lines: run });
      run = [];
    };
    for (const raw of chunk.split('\n')) {
      const line = raw.replace(/[ \t\u00a0]+/g, ' ').trim();
      if (!line) continue;
      const type = BULLET.test(line) ? 'ul' : NUMBER.test(line) ? 'ol' : null;
      if (!type) {
        run.push(line);
        continue;
      }
      flush();
      const item = line.replace(type === 'ul' ? BULLET : NUMBER, '');
      const last = blocks.at(-1);
      if (last?.type === type) last.items.push(item);
      else blocks.push({ type, items: [item], start: type === 'ol' ? parseInt(line, 10) : undefined });
    }
    flush();
  }
  return blocks;
}

/** Text typed in the CMS, laid out evenly. `justify` suits wide columns only. */
export default function FormattedText({ text, justify = false, className = '' }) {
  const blocks = parseText(text);
  if (!blocks.length) return null;
  return (
    <div className={`formatted-text${justify ? ' formatted-text--justify' : ''} ${className}`} lang="en">
      {blocks.map((b, i) => {
        if (b.type === 'p') return <p key={i}>{b.lines.map((l, j) => <span key={j}>{j > 0 && <br />}<InlineText text={l} /></span>)}</p>;
        const List = b.type;
        return <List key={i} start={b.start}>{b.items.map((item, j) => <li key={j}><InlineText text={item} /></li>)}</List>;
      })}
    </div>
  );
}
