import FormattedText from '../ui/FormattedText';
import GradSectionHeader from '../graduation/GradSectionHeader';
import { dayTimes, formatTimeRange, formatWeddingDate, mapHref, scheduleDays, sectionHeading } from '../../utils/weddings';
import { safeHref } from '../../utils/media';

function MapLink({ place, children = 'Get directions' }) {
  const href = mapHref(place);
  return href ? <a href={href} className="wed-detail__link" target="_blank" rel="noopener noreferrer">{children} ↗</a> : null;
}

/** The programme, one block per day, in time order. */
export function WeddingSchedule({ wedding }) {
  const days = scheduleDays(wedding);
  if (!days.length) return null;
  return (
    <section className="grad-section wed-schedule" id="wedding-schedule">
      <div className="grad-container">
        <GradSectionHeader label="Schedule" heading={sectionHeading(wedding, 'schedule')} />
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
      </div>
    </section>
  );
}

/** Date, venue, dress code, directions and any extra cards the studio added. */
export function WeddingDetails({ wedding }) {
  const { date, venue, address, location, mapUrl, dressCode, directions, details } = wedding;
  const cards = [
    date && { id: 'date', title: 'Date & Time', text: [formatWeddingDate(date, { weekday: 'long' }), dayTimes(wedding)].filter(Boolean).join('\n') },
    (venue || address || mapUrl) && {
      id: 'venue',
      title: 'Venue',
      text: [venue, address || location].filter(Boolean).join('\n'),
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
  if (!cards.length) return null;

  return (
    <section className="grad-section wed-details" id="wedding-details">
      <div className="grad-container">
        <GradSectionHeader label="Wedding Details" heading={sectionHeading(wedding, 'details')} />
        <div className="wed-details__grid">
          {cards.map((card) => (
            <div key={card.id} className="wed-detail" data-animate="fade-up">
              {card.title && <h3 className="wed-detail__title">{card.title}</h3>}
              <FormattedText text={card.text} className="wed-detail__text" />
              {card.action}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}
