import { LongArrowIcon } from '../graduation/icons';
import FormattedText from '../ui/FormattedText';
// Same visual language as the homepage hero: overlay, type scale, buttons.
import '../sections/HeroSection.css';

/**
 * Still-image hero for the Weddings page and for each couple's gallery.
 * `couple` is the cover of a couple's own page: centred, low on the picture so
 * their faces stay clear. `children` replaces the default buttons.
 */
export default function WeddingHero({ hero, couple = false, children }) {
  if (!hero) {
    return (
      <section className={`hero wed-hero${couple ? ' wed-hero--couple' : ''}`}>
        <div className="hero__bg"><div className="skeleton-block dark wed-hero__skeleton" /></div>
      </section>
    );
  }
  // Long names are set smaller so they don't climb over the couple's faces.
  const long = couple && hero.headline.length > 26 ? ' wed-hero--long' : '';
  return (
    <section className={`hero wed-hero${couple ? ' wed-hero--couple' : ''}${long}`} aria-label={hero.headline}>
      <div className="hero__bg">
        {hero.imageUrl && (
          <div className="hero__slide active">
            <img className="hero__slide-img" src={hero.imageUrl} alt="" decoding="async" />
          </div>
        )}
        <div className="hero__overlay" />
      </div>
      <div className="hero__inner">
        <div className="hero__content">
          {hero.label && <span className="hero-label">{hero.label}</span>}
          <h1 className="hero-heading">{hero.headline}</h1>
          <div className="hero-divider" />
          <FormattedText text={hero.subheadline} className="section-paragraph" />
          {children || (
            <div className="hero-buttons">
              {hero.ctaText && (
                <a href={hero.ctaLink || '#contact'} className="button hero-btn primary">
                  <span>{hero.ctaText}</span>
                  <LongArrowIcon />
                </a>
              )}
              {hero.secondaryCtaText && (
                <a href={hero.secondaryCtaLink || '#wedding-experience'} className="button hero-btn secondary">
                  <span>{hero.secondaryCtaText}</span>
                </a>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
