import FormattedText from '../ui/FormattedText';
import { storyText } from '../../utils/weddings';

/** From this length the text is a story, not a caption under a heading. */
export const STORY_FROM = 240;
/** Longer stories run in two columns on wide screens. */
const TWO_COLUMNS_FROM = 480;

/** The love story, on the Weddings page and on every couple's own page, which opens it with a big first letter. */
export default function LoveStory({ label, heading, text, bigInitial = false }) {
  const { length } = text.trim();
  const style = [
    'wed-lovestory__text',
    length <= STORY_FROM ? 'wed-lovestory__text--short' : bigInitial && 'wed-lovestory__text--initial',
    length > TWO_COLUMNS_FROM && 'wed-lovestory__text--columns',
  ].filter(Boolean).join(' ');
  return (
    <section className="wed-lovestory" id="wedding-story">
      <div className="wed-lovestory__inner">
        <header className="wed-lovestory__header" data-animate="fade-up">
          {label && <span className="grad-header__label">{label}</span>}
          {heading && <h2 className="grad-header__title">{heading}</h2>}
          <span className="wed-ornament" aria-hidden="true">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M12 21s-7.5-4.6-9.8-9.2C.5 8.3 2.4 4.5 6 4.5c2.3 0 4.2 1.3 6 3.7 1.8-2.4 3.7-3.7 6-3.7 3.6 0 5.5 3.8 3.8 7.3C19.5 16.4 12 21 12 21z" /></svg>
          </span>
        </header>
        <div data-animate="fade-up">
          <FormattedText text={storyText(text)} justify={length > STORY_FROM} className={style} />
        </div>
      </div>
    </section>
  );
}
