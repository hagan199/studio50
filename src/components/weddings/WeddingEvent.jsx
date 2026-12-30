import FormattedText from '../ui/FormattedText';
import GradSectionHeader from '../graduation/GradSectionHeader';
import { dayTimes, formatTimeRange, formatWeddingDate, mapHref, scheduleDays, sectionHeading } from '../../utils/weddings';
import { safeHref } from '../../utils/media';

function MapLink({ place, children = 'Get directions' }) {
  const href = mapHref(place);
  return href ? <a href={href} className="wed-detail__link" target="_blank" rel="noopener noreferrer">{children} ↗</a> : null;
}

/** The programme, one block per day in time order, then "Good to Know" if the studio shows it. */
export function WeddingSchedule({ wedding }) {
  const days = scheduleDays(wedding);
  const heading = sectionHeading(wedding, 'schedule');
  const cards = wedding.showDetails ? detailCards(wedding, days) : [];
  if (!days.length && !cards.length) return <ComingSoon label="Schedule" heading={heading} text="The order of events is on its way. Please check back soon." />;
  return (
    <section className="grad-section wed-schedule" id="wedding-schedule">
      <div className="grad-container">
        <GradSectionHeader label="Schedule" heading={heading} />
        {days.map((day) => (
          <div key={day.date || 'undated'} className="wed-day">
            {day.date && <h3 className="wed-day__date">{formatWeddingDate(day.date, { weekday: 'long' })}</h3>}
            <ol className="wed-day__events">
              {day.events.map((e) => (
                <li key={e.id} className="wed-event" data-animate="fade-up">
                  <p className="wed-event__time">{formatTimeRange(e.startTime, e.endTime)}</p>
                  <div className="wed-event__body">
                    {e.title && <h4 className="wed-event__title">{e.title}</h4>}
                    {(e.venue || e.address) && (
                      <p className="wed-event__place">
                        {e.venue && <strong>{e.venue}</strong>}
                        {e.address && <span>{e.address}</span>}
                      </p>
                    )}
                    <FormattedText text={e.description} className="wed-event__text" />
                    {e.dressCode && <p className="wed-event__dress"><strong>Dress code:</strong> {e.dressCode}</p>}
                    <MapLink place={e} />
                  </div>
                </li>
              ))}
            </ol>
          </div>
        ))}
        {cards.length > 0 && (
          <div className="wed-details">
            {days.length > 0 && <h3 className="wed-details__title">{sectionHeading(wedding, 'details')}</h3>}
            <div className="wed-details__grid">
              {cards.map((card) => (
                <div key={card.id} className="wed-detail" data-animate="fade-up">
                  {card.title && <h4 className="wed-detail__title">{card.title}</h4>}
                  <FormattedText text={card.text} className="wed-detail__text" />
                  {card.action}
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

/** A part of the page the studio has not filled in yet. */
export function ComingSoon({ label, heading, text }) {
  return (
    <section className="grad-section wed-soon">
      <div className="grad-container"><GradSectionHeader label={label} heading={heading} description={text} /></div>
    </section>
  );
}

/** Marks a one-line detail as bold when the studio asked for it. */
const strong = (on, text) => (on && text ? `**${text.replace(/[*~_]{2,}/g, '').trim()}**` : text);

/** Venue and map, dress code, directions and any cards the studio added. */
function detailCards(wedding, days) {
  const { date, venue, address, location, mapUrl, dressCode, directions, details, bold = {} } = wedding;
  return [
    // The programme already shows the wedding day, unless nothing is planned on it.
    date && !days.some((day) => day.date === date) && { id: 'date', title: 'Date & Time', text: [strong(bold.date, formatWeddingDate(date, { weekday: 'long' })), strong(bold.time, dayTimes(wedding))].filter(Boolean).join('\n') },
    (venue || address || mapUrl) && {
      id: 'venue',
      title: 'Venue',
      text: [strong(bold.venue, venue), address || location].filter(Boolean).join('\n'),
      action: <MapLink place={{ venue, address: address || location, mapUrl }}>View on map</MapLink>,
    },
    dressCode && { id: 'dress-code', title: 'Dress Code', text: dressCode },
    directions && { id: 'directions', title: 'Directions', text: directions },
    ...details.map((d) => {
      const href = safeHref(d.linkUrl);
      return {
        ...d,
        action: href && <a href={href} className="wed-detail__link" target="_blank" rel="noopener noreferrer">{d.linkLabel || 'Open link'} ↗</a>,
      };
    }),
  ].filter((card) => card && (card.title || card.text || card.action));
}
