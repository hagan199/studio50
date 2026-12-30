import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import { prefersReducedMotion } from '../../../utils/motion';
import { findGuide } from './guides';
import { countTargets, findTarget, isPageLoading, openPanel } from './targets';
import { exitGuide, finishGuide, setStep, startGuide } from './tourStore';

const PAD = 6;
const GAP = 14;
const EDGE = 12;
const TOPBAR = 76;
/** The same where a couple's tabs stay below the top bar. */
const TOPBAR_TABS = 150;
const TALL = 160;
/** How long a control may take to appear before the step does without it. */
const GIVE_UP_MS = 1500;
/** Pictures loading above the target can push it away again for this long. */
const KEEP_IN_VIEW_MS = 3000;

const clamp = (v, lo, hi) => Math.min(Math.max(v, lo), Math.max(lo, hi));
const boxOf = (el) => {
  const r = el.getBoundingClientRect();
  return { x: r.left, y: r.top, w: r.width, h: r.height };
};
const same = (a, b) => a === b || Boolean(a && b && Math.abs(a.x - b.x) + Math.abs(a.y - b.y) + Math.abs(a.w - b.w) + Math.abs(a.h - b.h) < 1);

/** Beside the target where there's room, else above or below, else in a corner. */
function placeBubble(t, { w, h }, view) {
  const middle = { x: (view.w - w) / 2, y: (view.h - h) / 2 };
  if (!t) return middle;
  const below = t.y + t.h + GAP;
  const above = t.y - GAP - h;
  if (view.w >= 640) {
    const y = clamp(t.y + t.h / 2 - h / 2, EDGE, view.h - h - EDGE);
    if (t.x + t.w + GAP + w + EDGE <= view.w) return { x: t.x + t.w + GAP, y };
    if (t.x - GAP - w >= EDGE) return { x: t.x - GAP - w, y };
  }
  const x = clamp(t.x + t.w / 2 - w / 2, EDGE, view.w - w - EDGE);
  if (below + h + EDGE <= view.h) return { x, y: below };
  if (above >= EDGE) return { x, y: above };
  // Too tall to sit beside: keep its heading, at the top, in view.
  return { x: view.w - w - EDGE, y: view.h - h - EDGE };
}

/** True when leaving this page would lose edits. */
const hasUnsaved = (touched) => Boolean(document.querySelector('.admin-save-bar--dirty')) || touched;
const isTyping = () => Boolean(document.activeElement?.matches('input, textarea, select, [contenteditable]'));

/**
 * Runs one walkthrough. Overview steps explain, with the page locked behind
 * them; steps marked `act` leave the highlighted control usable, so the admin
 * does the real task while being guided. `until` moves on by itself once the
 * thing it names appears.
 */
export default function TourRunner({ run, onSidebar }) {
  const guide = findGuide(run.id);
  const { index, dir } = run;
  const step = guide.steps[index];
  const path = step.path || guide.path;
  const lastStep = index === guide.steps.length - 1;

  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [view, setView] = useState(() => ({ w: window.innerWidth, h: window.innerHeight }));
  /** The step being shown and where its target is (null: nothing to point at). */
  const [shown, setShown] = useState(null);
  const [settled, setSettled] = useState(false);
  const [size, setSize] = useState({ w: 340, h: 200 });
  const bubble = useRef(null);
  const targetEl = useRef(null);
  /** Its `until` or `adds` has happened (or the admin came back to it). */
  const taskDone = useRef(false);
  const visited = useRef(-1);
  const touched = useRef(false);

  const go = useCallback((d) => {
    const next = index + d;
    if (next < 0) return;
    if (next >= guide.steps.length) finishGuide();
    else setStep(next, d);
  }, [index, guide]);

  // Not every editor tracks unsaved edits (Theme and SEO don't), so notice them here.
  useEffect(() => {
    touched.current = false;
    const onInput = (e) => { if (e.target.closest?.('.admin-editor')) touched.current = true; };
    const onClick = (e) => { if (/^Sav/.test(e.target.closest?.('button')?.textContent.trim() || '')) touched.current = false; };
    document.addEventListener('input', onInput);
    document.addEventListener('click', onClick);
    return () => {
      document.removeEventListener('input', onInput);
      document.removeEventListener('click', onClick);
    };
  }, [pathname]);

  useEffect(() => {
    const onResize = () => setView({ w: window.innerWidth, h: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  // On small screens the sidebar is a slide-out menu.
  const needsSidebar = Boolean(step.target?.nav || step.sidebar);
  useEffect(() => { onSidebar(needsSidebar); }, [needsSidebar, onSidebar]);
  useEffect(() => () => onSidebar(false), [onSidebar]);

  // Get to the step's page, find its target, let it come to rest, then follow it.
  useEffect(() => {
    setShown(null);
    setSettled(false);
    targetEl.current = null;

    if (pathname !== path) {
      // This step was already on show, so the admin left with the Back button.
      if (visited.current === index) {
        exitGuide();
        return undefined;
      }
      if (hasUnsaved(touched.current) && !window.confirm('This page has changes you have not saved. Continue the walkthrough and lose them?')) {
        exitGuide();
        return undefined;
      }
      navigate(path);
      return undefined;
    }
    visited.current = index;

    const skip = () => {
      const next = index + dir;
      if (next < 0) setStep(index + 1, 1); // nothing earlier applies: come back
      else if (next >= guide.steps.length) finishGuide();
      else setStep(next, dir);
    };

    const started = performance.now();
    let frame = 0;
    let ticks = 0;
    let ready = false;
    let countBefore = 0;
    let missingSince = null;
    let el = null;
    let last = null;
    let still = 0;
    let visible = false;
    let adminScrolled = false;
    const onScroll = () => { adminScrolled = true; };
    window.addEventListener('wheel', onScroll, { passive: true });
    window.addEventListener('touchmove', onScroll, { passive: true });

    // On phones the bubble sits below, so tall targets go to the top to leave it room.
    const narrow = window.innerWidth < 640;
    const barHeight = () => (document.querySelector('.wed-tabs') && window.innerWidth > 991 ? TOPBAR_TABS : TOPBAR);
    const bringIntoView = (smooth) => {
      const fits = el.getBoundingClientRect().height < (narrow ? TALL : window.innerHeight - 280);
      el.scrollIntoView({ block: fits ? 'center' : 'start', behavior: smooth && !prefersReducedMotion() ? 'smooth' : 'instant' });
    };

    const tick = () => {
      frame = requestAnimationFrame(tick);
      const now = performance.now();
      ticks += 1;

      if (!ready) {
        if (now - started < 120 || (isPageLoading() && now - started < 10000)) return;
        if (step.when && !step.when()) return skip();
        taskDone.current = Boolean(step.until && findTarget(step.until));
        if (taskDone.current && dir > 0) return skip();
        // Coming Back to an "add" step: the item is there, so Next must not add another.
        if (step.adds && dir < 0) taskDone.current = true;
        ready = true;
        openPanel(step.target);
        return;
      }
      if (!taskDone.current && ticks % 8 === 0) {
        if (step.until && findTarget(step.until)) return go(1);
        if (step.adds && visible && countTargets(step.adds) > countBefore) return go(1);
      }

      if (!el?.isConnected) {
        el = step.target && ticks % 4 === 0 ? findTarget(step.target) : null;
        if (!el) {
          targetEl.current = null;
          missingSince ??= now;
          // Say it without pointing rather than leave the admin waiting.
          if ((!step.target || now - missingSince > GIVE_UP_MS) && !visible) {
            visible = true;
            setShown({ index, box: null });
          }
          return;
        }
        missingSince = null;
        targetEl.current = el;
        last = null;
        still = 0;
        const r = el.getBoundingClientRect();
        const tall = narrow && r.height > TALL;
        if (r.top < barHeight() || r.bottom > window.innerHeight - (tall ? 340 : TOPBAR)) bringIntoView(true);
      }
      const box = boxOf(el);
      still = same(box, last) ? still + 1 : 0;
      last = box;
      const lost = box.y + box.h < TOPBAR || box.y > window.innerHeight - TOPBAR;
      if (still === 6 && lost && !step.target.nav && !step.sidebar && !adminScrolled && now - started < KEEP_IN_VIEW_MS) {
        bringIntoView(false);
        still = 0;
        return;
      }
      if (visible || still === 6) {
        if (!visible && step.adds) countBefore = countTargets(step.adds);
        visible = true;
        setShown((old) => (old?.index === index && same(old.box, box) ? old : { index, box }));
      }
    };
    frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('wheel', onScroll);
      window.removeEventListener('touchmove', onScroll);
    };
  }, [run, pathname, path, step, index, dir, guide, go, navigate]);

  const showing = shown?.index === index;
  const box = showing ? shown.box : null;

  // The bubble's own size decides where it goes, so measure it before it shows.
  useLayoutEffect(() => {
    if (!showing || !bubble.current) return;
    const { offsetWidth: w, offsetHeight: h } = bubble.current;
    if (w !== size.w || h !== size.h) setSize({ w, h });
  });

  useEffect(() => {
    if (!showing) return undefined;
    // Glide between steps, but stick to the target while the page scrolls.
    const timer = setTimeout(() => setSettled(true), 380);
    const field = step.act && step.target?.field && window.matchMedia('(pointer: fine)').matches
      && targetEl.current?.querySelector('input:not([type="file"]):not([type="checkbox"]), textarea, select, [contenteditable]');
    (field || bubble.current?.querySelector('[data-next]'))?.focus({ preventScroll: true });
    return () => clearTimeout(timer);
  }, [showing, step]);

  const next = () => {
    // `press` steps ask for one click, which Next can do for the admin.
    if (step.press && targetEl.current && !taskDone.current) targetEl.current.click();
    else go(1);
  };

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') exitGuide();
      else if (isTyping()) return;
      else if (e.key === 'ArrowRight') go(1);
      else if (e.key === 'ArrowLeft') go(-1);
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [go]);

  // Steps with a condition (e.g. "go back to the list first") aren't counted.
  const total = guide.steps.filter((s) => !s.when).length;
  const position = Math.max(1, guide.steps.slice(0, index + 1).filter((s) => !s.when).length);
  const usable = Boolean(step.act);
  const hole = box && { x: box.x - PAD, y: box.y - PAD, w: box.w + PAD * 2, h: box.h + PAD * 2 };
  const at = placeBubble(box, size, view);

  return createPortal(
    <div className="admin-tour">
      {/* Clicks: none reach the page while explaining; only the highlight does while doing. */}
      {!(usable && showing) && <div className="admin-tour__block" style={{ inset: 0 }} />}
      {usable && hole && (
        <>
          <div className="admin-tour__block" style={{ top: 0, left: 0, right: 0, height: Math.max(0, hole.y) }} />
          <div className="admin-tour__block" style={{ top: hole.y + hole.h, left: 0, right: 0, bottom: 0 }} />
          <div className="admin-tour__block" style={{ top: hole.y, left: 0, width: Math.max(0, hole.x), height: hole.h }} />
          <div className="admin-tour__block" style={{ top: hole.y, left: hole.x + hole.w, right: 0, height: hole.h }} />
        </>
      )}
      {!(usable && showing && !box) && (
        <div
          aria-hidden="true"
          className={`admin-tour__spot${hole ? ' has-target' : ''}${settled ? '' : ' is-moving'}`}
          style={hole ? { left: hole.x, top: hole.y, width: hole.w, height: hole.h } : { left: view.w / 2, top: view.h / 2, width: 0, height: 0 }}
        />
      )}

      {showing && (
        <div
          ref={bubble}
          role="dialog"
          aria-modal={!usable}
          aria-label={guide.title}
          aria-describedby="admin-tour-text"
          className="admin-tour__bubble"
          style={{ transform: `translate(${Math.round(at.x)}px, ${Math.round(at.y)}px)` }}
        >
          <div key={index} className="admin-tour__card">
            <div className="admin-tour__top">
              <span className="admin-tour__guide">{guide.title}</span>
              <button type="button" className="admin-tour__icon" onClick={() => startGuide(guide.id)} disabled={index === 0} title="Start again from the beginning" aria-label="Start again from the beginning">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 12a9 9 0 1 0 3-6.7L3 8" /><path d="M3 3v5h5" /></svg>
              </button>
              <button type="button" className="admin-tour__icon" onClick={exitGuide} title="Exit (Esc)" aria-label="Exit the walkthrough">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
              </button>
            </div>
            <div id="admin-tour-text" aria-live="polite">
              <p className="admin-tour__title">{step.title}</p>
              <p className="admin-tour__body">{step.body}</p>
              {step.do && <p className="admin-tour__do"><strong>Your turn:</strong> {step.do}</p>}
            </div>
            <div className="admin-tour__foot">
              <div className="admin-tour__progress">
                <span>{step.when ? 'Getting ready' : `Step ${position} of ${total}`}</span>
                <span className="admin-tour__bar" role="progressbar" aria-label="Walkthrough progress" aria-valuemin={0} aria-valuemax={total} aria-valuenow={position}>
                  <span style={{ width: `${(position / total) * 100}%` }} />
                </span>
              </div>
              {index > 0 && <button type="button" className="admin-btn admin-btn--sm" onClick={() => go(-1)}>Back</button>}
              {step.offer ? (
                <button type="button" className="admin-btn admin-btn--sm admin-btn--primary" data-next onClick={() => startGuide(step.offer)}>Show me how</button>
              ) : lastStep ? (
                <>
                  <button type="button" className="admin-btn admin-btn--sm" onClick={() => finishGuide({ openPanel: true })}>More guides</button>
                  <button type="button" className="admin-btn admin-btn--sm admin-btn--primary" data-next onClick={() => finishGuide()}>Done</button>
                </>
              ) : (
                <button type="button" className="admin-btn admin-btn--sm admin-btn--primary" data-next onClick={next}>
                  {step.until && !step.press ? 'Skip' : 'Next'}
                </button>
              )}
            </div>
          </div>
        </div>
      )}
    </div>,
    document.body
  );
}
