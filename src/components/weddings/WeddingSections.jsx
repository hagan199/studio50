import { useState } from 'react';
import { Link } from 'react-router-dom';
import useScrollAnimation from '../../hooks/useScrollAnimation';
import GradSectionHeader from '../graduation/GradSectionHeader';
import FormattedText from '../ui/FormattedText';
import Lightbox from '../graduation/Lightbox';
import { LongArrowIcon } from '../graduation/icons';
import { coupleNames, formatWeddingDate, galleryPath, storyText } from '../../utils/weddings';
import LockIcon from './LockIcon';

/** From here on the description is a story, not a caption under the heading. */
const STORY_FROM = 240;
/** Longer stories run in two columns on wide screens. */
const TWO_COLUMNS_FROM = 480;

function LoveStory({ block }) {
  return (
    <section className="wed-lovestory" id="wedding-story">
      <div className="wed-lovestory__inner">
        <header className="wed-lovestory__header" data-animate="fade-up">
          {block.label && <span className="grad-header__label">{block.label}</span>}
          {block.heading && <h2 className="grad-header__title">{block.heading}</h2>}
          <span className="wed-ornament" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.8-9.2C.5 8.3 2.4 4.5 6 4.5c2.3 0 4.2 1.3 6 3.7 1.8-2.4 3.7-3.7 6-3.7 3.6 0 5.5 3.8 3.8 7.3C19.5 16.4 12 21 12 21z" /></svg>
          </span>
        </header>
        <div data-animate="fade-up">
          <FormattedText
            text={storyText(block.description)}
            justify
            className={`wed-lovestory__text${block.description.length > TWO_COLUMNS_FROM ? ' wed-lovestory__text--columns' : ''}`}
          />
        </div>
      </div>
    </section>
  );
}

/** The steps; a long description in front of them becomes its own section. */
export function WeddingExperience({ block }) {
  const ref = useScrollAnimation([block]);
  const isStory = (block.description || '').trim().length > STORY_FROM;
  if (block.visible === false || (!block.items?.length && !isStory)) return null;
  return (
    <div ref={ref}>
    {isStory && <LoveStory block={block} />}
    {block.items?.length > 0 && (
    <section className={`grad-section wed-experience${isStory ? ' wed-experience--after-story' : ''}`} id="wedding-experience">
      <div className="grad-container">
        {!isStory && <GradSectionHeader label={block.label} heading={block.heading} description={block.description} />}
        <ol className="wed-steps">
          {block.items.map((item, i) => (
            <li key={item.id} className="wed-step" data-animate="fade-up" data-delay={i * 0.08}>
              <span className="wed-step__number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="wed-step__title">{item.title}</h3>
              <p className="wed-step__text">{item.text}</p>
            </li>
          ))}
        </ol>
      </div>
    </section>
    )}
    </div>
  );
}

/** Weddings whose couple agreed to be listed. Private ones still ask for their password. */
export function WeddingShowcase({ block, weddings }) {
  const ref = useScrollAnimation([block, weddings]);
  if (block.visible === false || !weddings.length) return null;
  return (
    <section className="grad-section wed-showcase" id="wedding-galleries" ref={ref}>
      <div className="grad-container">
        <GradSectionHeader label={block.label} heading={block.heading} description={block.description} />
        <div className="wed-cards">
          {weddings.map((w) => (
            <Link key={w.slug} to={galleryPath(w.slug)} className="wed-card" data-animate="fade-up">
              <span className="wed-card__media">
                {w.coverUrl && <img src={w.coverUrl} alt="" loading="lazy" decoding="async" />}
                {w.visibility !== 'public' && <span className="wed-card__lock"><LockIcon width={14} height={14} /> {w.visibility === 'private' ? 'Private' : 'Private photos'}</span>}
              </span>
              <span className="wed-card__body">
                {w.date && <span className="wed-card__date">{formatWeddingDate(w.date)}</span>}
                <span className="wed-card__names">{coupleNames(w)}</span>
                {w.intro && <span className="wed-card__intro">{w.intro}</span>}
                <span className="wed-card__link">View wedding <LongArrowIcon /></span>
              </span>
            </Link>
          ))}
        </div>
      </div>
    </section>
  );
}

export function WeddingPortfolio({ block }) {
  const [openIndex, setOpenIndex] = useState(null);
  const ref = useScrollAnimation([block]);
  const items = (block.items || []).filter((item) => item?.url);
  if (block.visible === false || !items.length) return null;
  return (
    <section className="grad-section grad-photos" id="wedding-portfolio" ref={ref}>
      <div className="grad-container">
        <GradSectionHeader label={block.label} heading={block.heading} description={block.description} />
        <div className="grad-masonry">
          {items.map((item, i) => (
            <button key={item.id} type="button" className="grad-masonry__item" onClick={() => setOpenIndex(i)} aria-label={`Open ${item.caption || `photo ${i + 1}`}`}>
              <img
                src={item.url}
                alt={item.caption || ''}
                loading="lazy"
                decoding="async"
                ref={(el) => { if (el?.complete) el.classList.add('is-loaded'); }}
                onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                onError={(e) => e.currentTarget.classList.add('is-loaded')}
              />
              {item.caption && <span className="grad-masonry__caption">{item.caption}</span>}
            </button>
          ))}
        </div>
      </div>
      <Lightbox items={items} index={openIndex} onChange={setOpenIndex} onClose={() => setOpenIndex(null)} />
    </section>
  );
}
