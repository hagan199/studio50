import { useState } from 'react';
import { Link } from 'react-router-dom';
import useScrollAnimation from '../../hooks/useScrollAnimation';
import GradSectionHeader from '../graduation/GradSectionHeader';
import FormattedText from '../ui/FormattedText';
import InlineText from '../ui/InlineText';
import Lightbox from '../graduation/Lightbox';
import { LongArrowIcon } from '../graduation/icons';
import { coupleNames, formatWeddingDate, galleryPath } from '../../utils/weddings';
import { plainText } from '../../utils/richText';
import LockIcon from './LockIcon';
import LoveStory, { STORY_FROM } from './LoveStory';

/** The steps; a long description in front of them becomes its own section. */
export function WeddingExperience({ block }) {
  const ref = useScrollAnimation([block]);
  const isStory = (block.description || '').trim().length > STORY_FROM;
  if (block.visible === false || (!block.items?.length && !isStory)) return null;
  return (
    <div ref={ref}>
    {isStory && <LoveStory label={block.label} heading={block.heading} text={block.description} />}
    {block.items?.length > 0 && (
    <section className={`grad-section wed-experience${isStory ? ' wed-experience--after-story' : ''}`} id="wedding-experience">
      <div className="grad-container">
        {!isStory && (
          <GradSectionHeader label={block.label} heading={block.heading}>
            <FormattedText text={block.description} className="grad-header__desc" />
          </GradSectionHeader>
        )}
        <ol className="wed-steps">
          {block.items.map((item, i) => (
            <li key={item.id} className="wed-step" data-animate="fade-up" data-delay={i * 0.08}>
              <span className="wed-step__number" aria-hidden="true">{String(i + 1).padStart(2, '0')}</span>
              <h3 className="wed-step__title">{item.title}</h3>
              <p className="wed-step__text"><InlineText text={item.text} /></p>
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
        <GradSectionHeader label={block.label} heading={block.heading} description={block.description && <InlineText text={block.description} />} />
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
                {w.intro && <span className="wed-card__intro">{plainText(w.intro)}</span>}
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
        <GradSectionHeader label={block.label} heading={block.heading} description={block.description && <InlineText text={block.description} />} />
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
