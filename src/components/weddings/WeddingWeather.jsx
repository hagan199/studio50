import { useEffect, useState } from 'react';
import api from '../../utils/api';
import { formatWeddingDate } from '../../utils/weddings';

const SKIES = { clear: 'Sunny', partly: 'Sun and clouds', cloudy: 'Cloudy', rain: 'Rain', storm: 'Thunderstorms' };
const RAINS = { Unlikely: 'rain unlikely', Possible: 'rain possible', Likely: 'rain likely', 'Not expected': 'no rain expected', 'A little': 'a little rain' };

function Icon({ sky }) {
  const cloud = sky && sky !== 'clear';
  return (
    <svg className="wed-weather__icon" viewBox="0 0 64 64" aria-hidden="true">
      <circle className="wed-weather__sun" cx={cloud ? 25 : 32} cy={cloud ? 24 : 32} r="14" />
      {cloud && <path className="wed-weather__cloud" d="M21 50a10 10 0 0 1 1.5-19.9A15 15 0 0 1 50.5 32.5 9 9 0 0 1 50 50z" />}
      {(sky === 'rain' || sky === 'storm') && <path className="wed-weather__rain" d="M27 54l-2 6M37 54l-2 6M47 54l-2 6" />}
    </svg>
  );
}

/**
 * One line before the RSVP: what the date is usually like, then the forecast
 * once it reaches the wedding day.
 */
export default function WeddingWeather({ slug, wedding, preview }) {
  const [weather, setWeather] = useState(); // undefined: loading, null: none to be had
  const { date } = wedding;
  const place = wedding.weather?.place;

  useEffect(() => {
    if (!place) return undefined;
    let live = true;
    api.get(`/api/weddings/g/${encodeURIComponent(slug)}/weather`, { params: preview ? { preview: 1 } : undefined })
      .then((res) => live && setWeather(res.data.weather))
      .catch(() => live && setWeather((known) => known || null));
    return () => { live = false; };
  }, [slug, place, date, preview]);

  if (!place) return null;
  const day = formatWeddingDate(date, { year: undefined });
  let title = weather === null ? 'The forecast will appear closer to the day' : 'Checking the weather…';
  let source = '';
  if (weather) {
    title = ['rain', 'storm'].includes(weather.sky) ? SKIES[weather.sky] : `${SKIES[weather.sky]}, ${RAINS[weather.rain]}`;
    source = weather.kind === 'usual' ? `Usual weather for ${day}, from NASA records` : `Forecast for ${day}, by MET Norway`;
  }

  return (
    <section className="wed-weather" id="wedding-weather" aria-label="Weather on the wedding day">
      <div className="grad-container">
        <div className="wed-weather__card">
          <Icon sky={weather?.sky} />
          <div className="wed-weather__words" aria-live="polite">
            <p className="wed-weather__place">Weather in {place}</p>
            <p className="wed-weather__title">{title}</p>
            {source && <p className="wed-weather__source">{source}</p>}
          </div>
          {weather && <p className="wed-weather__high">{weather.high}°C</p>}
        </div>
      </div>
    </section>
  );
}
