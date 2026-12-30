import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { VIEWS, viewPath } from '../../utils/weddings';

const READING_LINE = 200; // a part is current once its top passes this, below both menus

/**
 * The couple's own menu. It rests on top of the countdown, stays below the site
 * menu while the guest scrolls, and marks the part they are reading.
 */
export default function WeddingNav({ slug, onSelect }) {
  const [params] = useSearchParams();
  const [current, setCurrent] = useState('');
  const search = params.toString();

  useEffect(() => {
    let frame = 0;
    const update = () => {
      frame = 0;
      const passed = [...document.querySelectorAll('[data-part]')].filter((el) => el.getBoundingClientRect().top <= READING_LINE);
      setCurrent(passed.at(-1)?.dataset.part || '');
    };
    const onScroll = () => { frame ||= requestAnimationFrame(update); };
    update();
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onScroll);
    };
  }, []);

  return (
    <nav className="wed-nav" aria-label="Parts of this page">
      <ul>
        {VIEWS.map(([key, name]) => (
          <li key={key || 'welcome'}>
            <Link
              replace
              to={{ pathname: viewPath(slug, key), search: search && `?${search}` }}
              aria-current={current === key ? 'location' : undefined}
              onClick={() => onSelect(key)}
            >
              {name.replace('Our Love', 'Our\u00a0Love')}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
