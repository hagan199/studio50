import { useEffect, useId, useRef, useState } from 'react';
import { ArrowIcon } from '../graduation/icons';

// Same breakpoint as the slide-out menu in Navbar.css.
const isBar = () => window.matchMedia('(min-width: 1280px)').matches;

/**
 * A menu link that opens a list: a dropdown in the desktop bar (hover, click
 * or keyboard), an accordion in the slide-out menu.
 * items: [{ label, href }]; onSelect(event, href) follows a link.
 */
export default function NavDropdown({ label, items, active, currentPath, onSelect }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);
  const button = useRef(null);
  const hovering = useRef(false);
  const listId = useId();

  useEffect(() => {
    if (!open) return undefined;
    const onPointerDown = (e) => { if (!root.current?.contains(e.target)) setOpen(false); };
    const onKeyDown = (e) => {
      if (e.key !== 'Escape') return;
      setOpen(false);
      if (root.current?.contains(document.activeElement)) button.current?.focus();
    };
    document.addEventListener('pointerdown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('pointerdown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={root}
      className={`nav-dropdown${open ? ' is-open' : ''}`}
      onPointerEnter={(e) => {
        if (e.pointerType !== 'mouse' || !isBar()) return;
        hovering.current = true;
        setOpen(true);
      }}
      onPointerLeave={() => {
        if (!hovering.current) return;
        hovering.current = false;
        setOpen(false);
      }}
      onBlur={(e) => { if (e.relatedTarget && !root.current.contains(e.relatedTarget)) setOpen(false); }}
    >
      <button
        ref={button}
        type="button"
        className={`nav-link nav-dropdown__toggle${active ? ' active' : ''}`}
        aria-expanded={open}
        aria-controls={listId}
        // Hovering already opened it, so a mouse click must not close it again.
        onClick={() => setOpen((v) => hovering.current || !v)}
      >
        {label}
        <ArrowIcon direction="down" className="nav-dropdown__arrow" width={14} height={14} strokeWidth={2.5} />
      </button>
      <div className="nav-dropdown__panel" id={listId}>
        <ul className="nav-dropdown__list">
          {items.map((item) => (
            <li key={item.href}>
              <a
                href={item.href}
                className="nav-dropdown__link"
                aria-current={currentPath === item.href ? 'page' : undefined}
                onClick={(e) => { setOpen(false); onSelect(e, item.href); }}
              >
                {item.label}
              </a>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
