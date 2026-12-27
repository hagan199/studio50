import { useEffect, useMemo, useState } from 'react';
import api from '../../utils/api';
import useScrollAnimation from '../../hooks/useScrollAnimation';
import { isSectionVisible } from '../../utils/sections';
import { LongArrowIcon } from '../graduation/icons';
import ServiceAnchor from '../ui/ServiceAnchor';
import './MarqueeSection.css';

const words = (text) => String(text ?? '').toLowerCase().match(/[a-z0-9]+/g) || [];

/**
 * Text for a panel: the panel's own description, else the one written for the
 * same service in Admin > Services. Names there can differ slightly ("Website
 * Design" / "Website Development"), so the first word is enough to match.
 */
function describe(category, services) {
  if (category.description) return category.description;
  const name = words(category.label);
  const match =
    services.find((s) => words(s.title).join(' ') === name.join(' ')) ||
    services.find((s) => name.length > 0 && words(s.title)[0] === name[0]);
  return match?.description || '';
}

/**
 * The "Our Services" block (CMS id "marquee", from when it was a scrolling
 * strip). One panel per service; hovering, tapping or tabbing to a panel and
 * pressing Enter opens it.
 */
export default function MarqueeSection() {
  const [data, setData] = useState(null);
  const [services, setServices] = useState([]);
  const [gridShown, setGridShown] = useState(true);
  const [active, setActive] = useState(0);
  const animRef = useScrollAnimation([data]);

  useEffect(() => {
    api.get('/api/content').then((res) => {
      setData(res.data.marquee);
      // This is the "Our Services" block. It takes the #services id unless
      // the optional services grid is switched on, which then owns it.
      setGridShown(isSectionVisible(res.data, 'services'));
    }).catch(() => {});
    api.get('/api/services').then((res) => setServices(res.data?.items || [])).catch(() => {});
  }, []);

  const panels = useMemo(
    () => (data?.categories || [])
      .filter((c) => c.label || c.imageUrl)
      .map((c) => ({ ...c, text: describe(c, services) })),
    [data, services]
  );

  if (!data) return null;

  // Blank lines split the closing note; its last part is the sign-off line.
  const notes = (data.footerNote || '').split(/\n\s*\n/).map((n) => n.trim()).filter(Boolean);
  const signOff = notes.length > 1 ? notes.pop() : '';

  return (
    <section className="svc" id={gridShown ? undefined : 'services'} ref={animRef}>
      {/* Keeps older #awards links working */}
      <span id="awards" className="service-anchor" aria-hidden="true" />
      <ServiceAnchor id="graphicdesign" />
      <div className="svc__inner">
        <div className="svc__header">
          <h2 className="svc__title" data-animate="fade-up">{data.heading}</h2>
          {data.subheading && <p className="svc__intro" data-animate="fade-up" data-delay="0.1">{data.subheading}</p>}
        </div>

        {panels.length > 0 && (
          <ul className="svc__panels" data-animate="fade-up" data-delay="0.15">
            {panels.map((panel, i) => {
              const open = i === active;
              const bodyId = `service-panel-${i}`;
              return (
                <li
                  key={panel.id || i}
                  className={`svc-panel${open ? ' is-open' : ''}`}
                  // Mouse only: on touch the tap itself opens the panel.
                  onPointerEnter={(e) => e.pointerType === 'mouse' && setActive(i)}
                >
                  {panel.imageUrl && <img className="svc-panel__img" src={panel.imageUrl} alt="" loading="lazy" decoding="async" />}
                  <button type="button" className="svc-panel__toggle" aria-expanded={open} aria-controls={bodyId} onClick={() => setActive(i)}>
                    <span className="svc-panel__number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
                    <span className="svc-panel__name">{panel.label}</span>
                  </button>
                  <div className="svc-panel__body" id={bodyId} inert={!open}>
                    <h3 className="svc-panel__title">{panel.label}</h3>
                    {panel.text && <p className="svc-panel__text">{panel.text}</p>}
                    <a href="#contact" className="svc-panel__cta">Get in touch <LongArrowIcon /></a>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {(notes.length > 0 || signOff) && (
          <div className="svc__footer" data-animate="fade-up">
            {notes.length > 0 && <p className="svc__note">{notes.join('\n')}</p>}
            {signOff && <p className="svc__signoff">{signOff}</p>}
          </div>
        )}
      </div>
    </section>
  );
}
