import { useEffect, useState } from 'react';
import { formatWeddingDate, weddingStart } from '../../utils/weddings';

const SECOND = 1000;
const UNITS = [['Days', 86400], ['Hours', 3600], ['Minutes', 60], ['Seconds', 1]];

/** Directly under the cover. On the day, and afterwards, it turns into a note. */
export default function WeddingCountdown({ wedding }) {
  const start = weddingStart(wedding);
  const [now, setNow] = useState(Date.now);
  const waiting = start !== null && now < start;

  useEffect(() => {
    if (!waiting) return undefined;
    const timer = setInterval(() => setNow(Date.now()), SECOND);
    return () => clearInterval(timer);
  }, [waiting]);

  if (start === null || wedding.showCountdown === false) return null;
  const date = formatWeddingDate(wedding.date, { weekday: 'long' });

  if (!waiting) {
    const today = new Date(now).toISOString().slice(0, 10) === wedding.date;
    return (
      <section className="wed-countdown" aria-label="Wedding date">
        <p className="wed-countdown__label">{today ? 'Today is the day' : 'Happily married since'}</p>
        <p className="wed-countdown__date">{date}</p>
      </section>
    );
  }

  let left = Math.ceil((start - now) / SECOND);
  return (
    <section className="wed-countdown" aria-label={`Countdown to ${date}`}>
      <p className="wed-countdown__label">Counting down to our big day</p>
      <div className="wed-countdown__units" role="timer">
        {UNITS.map(([name, size]) => {
          const value = Math.floor(left / size);
          left -= value * size;
          return (
            <div key={name} className="wed-countdown__unit">
              <span className="wed-countdown__number">{String(value).padStart(2, '0')}</span>
              <span className="wed-countdown__name">{value === 1 ? name.slice(0, -1) : name}</span>
            </div>
          );
        })}
      </div>
      <p className="wed-countdown__date">{date}</p>
    </section>
  );
}
