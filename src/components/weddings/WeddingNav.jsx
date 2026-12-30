import { useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { VIEWS, viewPath } from '../../utils/weddings';

const SITE_MENU = 88; // height of the site's own menu, which stays on top

/**
 * The couple's own menu. It lies over the foot of the cover, and sticks below
 * the site menu once the guest scrolls past.
 */
export default function WeddingNav({ slug, view, onSelect }) {
  const [params] = useSearchParams();
  const [stuck, setStuck] = useState(false);
  const mark = useRef(null);
  const search = params.toString();

  useEffect(() => {
    const observer = new IntersectionObserver(
      ([entry]) => setStuck(!entry.isIntersecting && entry.boundingClientRect.top <= SITE_MENU),
      { rootMargin: `-${SITE_MENU}px 0px 0px 0px` }
    );
    observer.observe(mark.current);
    return () => observer.disconnect();
  }, []);

  return (
    <>
      <span ref={mark} className="wed-nav__mark" aria-hidden="true" />
      <nav className={`wed-nav${stuck ? ' is-stuck' : ''}`} aria-label="Wedding pages">
        <ul>
          {VIEWS.map(([key, name]) => (
            <li key={key || 'welcome'}>
              <Link
                to={{ pathname: viewPath(slug, key), search: search && `?${search}` }}
                aria-current={view === key ? 'page' : undefined}
                onClick={() => onSelect(key)}
              >
                {name}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </>
  );
}
