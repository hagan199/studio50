import { useCallback, useEffect, useRef, useState } from 'react';
import { slideStyle } from '../../utils/coverSlides';
import { prefersReducedMotion } from '../../utils/motion';
import { videoThumbSrc } from '../../utils/media';

const SLIDE_MS = 5000; // the bar animation in HeroSection.css takes as long
const VIDEO_MAX_MS = 30000; // a long film gives way to the next slide
const STALL_MS = 8000;
const SWIPE_PX = 45;

/** Which cover slide is showing; moves on by itself unless paused. */
export function useCoverSlides(slides) {
  const count = slides.length;
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(prefersReducedMotion);
  const touch = useRef(null);
  const current = index < count ? index : 0;
  const isVideo = Boolean(slides[current]?.video);
  const next = useCallback(() => setIndex((i) => ((i < count ? i : 0) + 1) % Math.max(1, count)), [count]);

  useEffect(() => {
    if (count < 2 || paused || isVideo) return undefined; // a video says itself when it is done
    const timer = setTimeout(next, SLIDE_MS);
    return () => clearTimeout(timer);
  }, [count, current, paused, isVideo, next]);

  const events = count < 2 ? {} : {
    onTouchStart: (e) => { touch.current = [e.touches[0].clientX, e.touches[0].clientY]; },
    onTouchEnd: (e) => {
      if (!touch.current) return;
      const dx = e.changedTouches[0].clientX - touch.current[0];
      const dy = e.changedTouches[0].clientY - touch.current[1];
      touch.current = null;
      if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(dy) * 1.5) setIndex((current + (dx < 0 ? 1 : -1) + count) % count);
    },
  };
  return { slides, current, paused, setIndex, setPaused, next, events };
}

/** A silent clip. Calls `onDone` at its end, or when the browser won't play it. */
function CoverVideo({ slide, active, alone, paused, onDone }) {
  const video = useRef(null);

  useEffect(() => {
    const v = video.current;
    v.muted = true; // phones only start silent videos by themselves
    if (!active) {
      v.pause();
      return;
    }
    v.currentTime = 0;
  }, [active]);

  useEffect(() => {
    const v = video.current;
    if (!active) return undefined;
    if (paused) {
      v.pause();
      return undefined;
    }
    let blocked;
    // Refused, e.g. in a phone's battery saver: its first frame acts as a picture.
    v.play().catch(() => { if (!alone) blocked = setTimeout(onDone, SLIDE_MS); });
    if (alone) return () => clearTimeout(blocked);
    let seen = v.currentTime;
    const stall = setInterval(() => {
      if (v.currentTime === seen) onDone();
      seen = v.currentTime;
    }, STALL_MS);
    const limit = setTimeout(onDone, VIDEO_MAX_MS);
    return () => { clearTimeout(blocked); clearTimeout(limit); clearInterval(stall); };
  }, [active, alone, paused, onDone]);

  return (
    <video
      ref={video}
      className="hero__slide-img cover-img"
      src={videoThumbSrc(slide.url)}
      style={slideStyle(slide)}
      muted
      playsInline
      loop={alone}
      preload={active ? 'auto' : 'metadata'}
      disablePictureInPicture
      tabIndex={-1}
      aria-hidden="true"
      onEnded={alone ? undefined : onDone}
    />
  );
}

export function CoverMedia({ show }) {
  const { slides, current, paused, next } = show;
  const count = slides.length;
  return slides.map((slide, i) => {
    // The one showing and its neighbours: the rest are downloaded in time.
    const distance = Math.min(Math.abs(i - current), count - Math.abs(i - current));
    const active = i === current;
    let media = null;
    if (distance < 2 && slide.video) media = <CoverVideo slide={slide} active={active} alone={count === 1} paused={paused} onDone={next} />;
    else if (distance < 2) media = <img className="hero__slide-img cover-img" src={slide.url} style={slideStyle(slide)} alt="" fetchPriority={i === 0 ? 'high' : 'low'} decoding="async" />;
    return <div key={slide.id} className={`hero__slide${active ? ' active' : ''}`}>{media}</div>;
  });
}

export function CoverControls({ show }) {
  const { slides, current, paused, setIndex, setPaused } = show;
  const count = slides.length;
  if (!slides.some((s) => s.video) && count < 2) return null;
  return (
    <div className="cover-controls" role="group" aria-label="Cover slideshow">
      <button type="button" className="cover-pause" onClick={() => setPaused(!paused)} aria-label={paused ? 'Play the slideshow' : 'Pause the slideshow'}>
        <svg width="12" height="12" viewBox="0 0 12 12" fill="currentColor" aria-hidden="true">{paused ? <path d="M2 0l10 6-10 6z" /> : <path d="M1 0h3.5v12H1zM7.5 0H11v12H7.5z" />}</svg>
      </button>
      {count > 1 && slides.map((slide, i) => (
        <button key={slide.id} type="button" className="cover-dot" onClick={() => setIndex(i)} aria-label={`Show slide ${i + 1} of ${count}`} aria-current={i === current}>
          <span className={`hero-bar${i === current ? ' active' : ''}${paused || slide.video ? ' is-still' : ''}`} />
        </button>
      ))}
    </div>
  );
}
