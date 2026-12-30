import { useRef, useState } from 'react';
import { moveItem, videoThumbSrc } from '../../utils/media';
import { MAX_SLIDES, MAX_ZOOM, dragBy, slidePlace } from '../../utils/coverSlides';

const DEVICES = [['computer', 'Computer'], ['phone', 'Phone']];
/** A picture, or the clip itself as its own preview. */
function Media({ slide, innerRef, ...rest }) {
  if (!slide.video) return <img ref={innerRef} src={slide.url} alt="" draggable={false} {...rest} />;
  return <video ref={innerRef} src={videoThumbSrc(slide.url)} muted playsInline preload="metadata" {...rest} />;
}
const sizeOf = (el) => [el?.naturalWidth || el?.videoWidth || 0, el?.naturalHeight || el?.videoHeight || 0];

const NUDGES = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };

/** Drag and zoom one picture in a frame shaped like the cover, or like `ratio`. */
export function Positioner({ slide, device = 'computer', title, ratio, start, onChange }) {
  const frame = useRef(null);
  const image = useRef(null);
  const drag = useRef(null);
  const { x, y, zoom } = slidePlace(slide, device);
  const move = (changes) => onChange({ x, y, zoom, ...changes });

  const onPointerDown = (e) => {
    if (!sizeOf(image.current)[0] || e.button) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { px: e.clientX, py: e.clientY, x, y };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    const { clientWidth: w, clientHeight: h } = frame.current;
    const [naturalWidth, naturalHeight] = sizeOf(image.current);
    const size = Math.max(w / naturalWidth, h / naturalHeight) * zoom;
    const { px, py, x: fromX, y: fromY } = drag.current;
    move({
      x: Math.round(dragBy(fromX, e.clientX - px, naturalWidth * size, w) * 10) / 10,
      y: Math.round(dragBy(fromY, e.clientY - py, naturalHeight * size, h) * 10) / 10,
    });
  };
  const stop = () => { drag.current = null; };
  const onKeyDown = (e) => {
    const step = NUDGES[e.key];
    if (!step) return;
    e.preventDefault();
    move({ x: Math.min(100, Math.max(0, x + step[0])), y: Math.min(100, Math.max(0, y + step[1])) });
  };

  return (
    <div className={`cover-editor__stage cover-editor__stage--${device}`}>
      <div
        ref={frame}
        className={`cover-editor__frame${title ? '' : ' is-plain'}`}
        style={ratio && { aspectRatio: ratio }}
        tabIndex={0}
        role="group"
        aria-label="Picture position. Drag the picture, or use the arrow keys."
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={stop}
        onPointerCancel={stop}
        onKeyDown={onKeyDown}
      >
        <Media
          innerRef={image}
          slide={slide}
          style={{ objectPosition: `${x}% ${y}%`, transformOrigin: `${x}% ${y}%`, transform: `scale(${zoom})` }}
        />
        {title && <span className="cover-editor__menu" aria-hidden="true">Menu</span>}
        {title && <span className="cover-editor__title" aria-hidden="true">{title}</span>}
      </div>
      <div className="cover-editor__zoom">
        <label>
          Zoom
          <input type="range" min="1" max={MAX_ZOOM} step="0.05" value={zoom} onChange={(e) => move({ zoom: Number(e.target.value) })} />
          <span>{Math.round(zoom * 100)}%</span>
        </label>
        <button type="button" className="admin-btn admin-btn--sm" onClick={() => onChange(start)}>Reset</button>
      </div>
    </div>
  );
}

/**
 * The pictures and videos of a cover: add, order, remove and position them.
 * `onUpload(files)` and `onRemove(slide)` decide where the files live.
 * With a `ratio` it holds plain pictures, placed the same on every screen.
 */
export default function CoverEditor({ slides, onChange, onUpload, onRemove, busy, error, accept, title, start, ratio, max = MAX_SLIDES }) {
  const [selected, setSelected] = useState('');
  const [device, setDevice] = useState('computer');
  const input = useRef(null);
  const slide = slides.find((s) => s.id === selected) || slides[0];

  const setPlace = (place) => onChange(slides.map((s) => {
    if (s.id !== slide.id) return s;
    return device === 'phone' ? { ...s, phone: place } : { ...s, ...place, phone: s.phone || null };
  }));

  return (
    <div className="cover-editor">
      {slides.length > 0 && (
        <ul className="cover-editor__list">
          {slides.map((s, i) => (
            <li key={s.id} className={`cover-editor__item${s === slide ? ' is-selected' : ''}`}>
              <button type="button" className="cover-editor__thumb" aria-pressed={s === slide} aria-label={`Position slide ${i + 1}`} onClick={() => setSelected(s.id)}>
                <Media slide={s} />
                <span>{i + 1}{s.video && ' ▶ Video'}</span>
              </button>
              <div className="cover-editor__actions">
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === 0} aria-label={`Move slide ${i + 1} earlier`} onClick={() => onChange(moveItem(slides, i, -1))}>←</button>
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === slides.length - 1} aria-label={`Move slide ${i + 1} later`} onClick={() => onChange(moveItem(slides, i, 1))}>→</button>
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" disabled={Boolean(busy)} aria-label={`Remove slide ${i + 1}`} onClick={() => window.confirm(`Remove this ${ratio ? '' : 'cover '}${s.video ? 'video' : 'picture'}?`) && onRemove(s)}>Remove</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      <div className="wed-admin-actions">
        <button type="button" className="admin-btn admin-btn--secondary" disabled={Boolean(busy) || slides.length >= max} onClick={() => input.current?.click()}>
          {busy || (ratio ? '+ Add pictures' : '+ Add pictures or videos')}
        </button>
      </div>
      <p className="admin-field__hint">Up to {max}.{!ratio && ' Videos play without sound: short MP4 clips of under 30 seconds load fastest, above all on phones.'}</p>
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <input ref={input} type="file" accept={accept} multiple hidden onChange={(e) => {
        const files = [...e.target.files].slice(0, max - slides.length);
        e.target.value = '';
        if (files.length) onUpload(files);
      }} />
      {slide && (
        <div className="cover-editor__position">
          <div className="cover-editor__head">
            <strong>Position {slide.video ? 'video' : 'picture'} {slides.indexOf(slide) + 1}</strong>
            {!ratio && <div className="cover-editor__devices" role="group" aria-label="Screen">
              {DEVICES.map(([key, name]) => (
                <button key={key} type="button" className={`rich-text__btn${device === key ? ' is-on' : ''}`} aria-pressed={device === key} onClick={() => setDevice(key)}>{name}</button>
              ))}
            </div>}
          </div>
          <p className="grad-admin-note">
            Drag the {slide.video ? 'video' : 'picture'} to choose what shows, and zoom in to move it further. {!ratio && (device === 'phone' ? 'This is only for phones.' : 'Phones use this too, until you set them separately.')}
          </p>
          <Positioner key={`${slide.id}-${device}`} slide={slide} device={device} title={title} ratio={ratio} start={start} onChange={setPlace} />
        </div>
      )}
    </div>
  );
}
