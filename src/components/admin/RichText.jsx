import { useEffect, useRef, useState } from 'react';
import { fromEditor, toEditorHtml } from '../../utils/richText';

const STYLES = [
  ['bold', 'Bold', <b key="b">B</b>],
  ['italic', 'Italic', <i key="i">I</i>],
  ['underline', 'Underline', <u key="u">U</u>],
];
const LISTS = [
  ['insertUnorderedList', 'Bullet list', '• List'],
  ['insertOrderedList', 'Numbered list', '1. List'],
];

/**
 * A small text editor: what the admin sees is what the page shows. The value
 * is plain text with marks (utils/richText.js), never HTML.
 */
export default function RichText({ value, onChange, rows = 2, placeholder = '', lists = true }) {
  const box = useRef(null);
  const written = useRef(null);
  const [active, setActive] = useState({});
  const buttons = lists ? [...STYLES, ...LISTS] : STYLES;

  // Only redraw for changes from outside, or the cursor would jump while typing.
  useEffect(() => {
    if ((value ?? '') === written.current) return;
    written.current = value ?? '';
    box.current.innerHTML = toEditorHtml(written.current);
  }, [value]);

  useEffect(() => {
    const label = box.current.closest('.admin-field')?.querySelector('.admin-field__label');
    if (label) box.current.setAttribute('aria-label', label.textContent);
    const update = () => {
      const inside = document.activeElement === box.current;
      setActive((old) => {
        const next = {};
        if (inside) for (const [command] of [...STYLES, ...LISTS]) next[command] = document.queryCommandState(command);
        return Object.keys({ ...old, ...next }).some((k) => Boolean(old[k]) !== Boolean(next[k])) ? next : old;
      });
    };
    document.addEventListener('selectionchange', update);
    return () => document.removeEventListener('selectionchange', update);
  }, []);

  const read = () => {
    const text = fromEditor(box.current);
    if (text === written.current) return;
    written.current = text;
    onChange(text);
  };

  const run = (command, argument) => {
    box.current.focus();
    document.execCommand('styleWithCSS', false, false);
    document.execCommand(command, false, argument);
    read();
    document.dispatchEvent(new Event('selectionchange'));
  };

  /** Keeps bold and lists from Word, Google Docs or an email; drops the rest. */
  const paste = (e) => {
    e.preventDefault();
    const html = e.clipboardData.getData('text/html');
    const text = html
      ? fromEditor(new DOMParser().parseFromString(html, 'text/html').body, { pasted: true })
      : e.clipboardData.getData('text/plain').replace(/\r\n?/g, '\n');
    if (!text) return;
    const clean = toEditorHtml(text);
    // A few words go into the current line; longer text brings its own lines.
    const single = !text.includes('\n') && clean.startsWith('<div>');
    run('insertHTML', single ? clean.slice(5, -6) : clean);
  };

  return (
    <div className="rich-text">
      <div className="rich-text__bar" role="toolbar" aria-label="Text formatting">
        {buttons.map(([command, name, face]) => (
          <button
            key={command}
            type="button"
            className={`rich-text__btn${active[command] ? ' is-on' : ''}`}
            aria-pressed={Boolean(active[command])}
            aria-label={name}
            title={name}
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => run(command)}
          >
            {face}
          </button>
        ))}
        <button type="button" className="rich-text__btn" title="Remove bold, italic and underline from the selected text" onMouseDown={(e) => e.preventDefault()} onClick={() => run('removeFormat')}>Clear</button>
      </div>
      <div
        ref={box}
        className={`rich-text__box admin-field__textarea${value ? '' : ' is-empty'}`}
        contentEditable
        role="textbox"
        aria-multiline="true"
        data-placeholder={placeholder}
        style={{ minHeight: `${rows * 1.6 + 1.6}em` }}
        onInput={read}
        onPaste={paste}
        onDrop={(e) => e.preventDefault()}
      />
    </div>
  );
}
