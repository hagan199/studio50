import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { GUIDES, OVERVIEW, PAGES, findGuide, guidesFor, tipsFor } from './guides';
import { closePanel, startGuide, useTour } from './tourStore';

const minutes = (guide) => {
  const n = guide.steps.filter((s) => !s.when).length;
  return `${n} step${n === 1 ? '' : 's'}`;
};

function GuideButton({ guide, done }) {
  return (
    <li>
      <button type="button" className="admin-help__item" onClick={() => startGuide(guide.id)}>
        <span className="admin-help__item-text">
          <span className="admin-help__item-title">{guide.title}</span>
          <span className="admin-help__item-meta">{guide.about ? `${guide.about} · ` : ''}{minutes(guide)}</span>
        </span>
        {done && <span className="admin-help__done" title="You have finished this one">✓<span className="admin-help__sr"> Finished</span></span>}
        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><polyline points="9 18 15 12 9 6" /></svg>
      </button>
    </li>
  );
}

const matches = (guide, query) => {
  const text = `${guide.title} ${guide.about || ''} ${guide.keywords || ''} ${PAGES[guide.path] || ''}`.toLowerCase();
  return query.toLowerCase().split(/\s+/).filter(Boolean).every((word) => text.includes(word));
};

/** "Show me around": the tour, help for this page, and every how-to, searchable. */
export default function HelpPanel({ pathname }) {
  const { done, last } = useTour();
  const [query, setQuery] = useState('');
  const search = useRef(null);
  const panel = useRef(null);

  useEffect(() => { search.current?.focus({ preventScroll: true }); }, []);

  const onKeyDown = (e) => {
    if (e.key === 'Escape') return closePanel();
    if (e.key !== 'Tab') return undefined;
    const stops = [...panel.current.querySelectorAll('button, input')];
    const [first, end] = [stops[0], stops.at(-1)];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); end.focus(); }
    else if (!e.shiftKey && document.activeElement === end) { e.preventDefault(); first.focus(); }
    return undefined;
  };

  const list = (guides) => (
    <ul className="admin-help__list">
      {guides.map((g) => <GuideButton key={g.id} guide={g} done={done.includes(g.id)} />)}
    </ul>
  );

  const searching = query.trim().length > 0;
  const found = searching ? GUIDES.filter((g) => matches(g, query)) : [];
  const tips = tipsFor(pathname);
  const here = [...(tips ? [tips] : []), ...guidesFor(pathname)];
  const paused = last && findGuide(last.id);
  const elsewhere = Object.keys(PAGES).filter((path) => path !== pathname && guidesFor(path).length);

  return createPortal(
    <div className="admin-help" onKeyDown={onKeyDown}>
      <div className="admin-help__backdrop" onClick={closePanel} />
      <aside ref={panel} className="admin-help__panel" role="dialog" aria-modal="true" aria-label="Show me around">
        <header className="admin-help__header">
          <div>
            <h2>Show me around</h2>
            <p>Pick what you want to do, and I’ll guide you through it on the page.</p>
          </div>
          <button type="button" className="admin-tour__icon" onClick={closePanel} aria-label="Close">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true"><path d="M18 6 6 18M6 6l12 12" /></svg>
          </button>
        </header>

        <input
          ref={search}
          type="search"
          className="admin-field__input"
          placeholder="What do you want to do? e.g. photos, price, logo"
          aria-label="Search the guides"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />

        <div className="admin-help__body">
          {searching ? (
            <section aria-live="polite">
              <h3>{found.length ? `${found.length} guide${found.length === 1 ? '' : 's'}` : 'Nothing found'}</h3>
              {found.length ? list(found) : <p className="admin-help__empty">Try a simpler word, such as “photo”, “wedding” or “colour”.</p>}
            </section>
          ) : (
            <>
              <button type="button" className="admin-help__hero" onClick={() => startGuide(OVERVIEW.id)}>
                <strong>{done.includes(OVERVIEW.id) ? 'Take the full tour again' : 'Take the full tour'}</strong>
                <span>What each part of the CMS is for · {minutes(OVERVIEW)}, about 2 minutes</span>
              </button>

              {paused && (
                <section>
                  <h3>Where you left off</h3>
                  <div className="admin-help__paused">
                    <span>{paused.title}</span>
                    <button type="button" className="admin-btn admin-btn--sm admin-btn--primary" onClick={() => startGuide(last.id, last.index)}>Continue</button>
                    <button type="button" className="admin-btn admin-btn--sm" onClick={() => startGuide(last.id)}>Restart</button>
                  </div>
                </section>
              )}

              {here.length > 0 && <section><h3>On this page: {PAGES[pathname]}</h3>{list(here)}</section>}
              {elsewhere.map((path) => <section key={path}><h3>{PAGES[path]}</h3>{list(guidesFor(path))}</section>)}
            </>
          )}
        </div>
      </aside>
    </div>,
    document.body
  );
}
