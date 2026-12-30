import { useEffect, useId, useState } from 'react';
import api from '../../utils/api';
import { formatTimeRange, formatWeddingDate, weddingStart } from '../../utils/weddings';

const SKIES = { clear: 'Sunny', partly: 'Sun and clouds', cloudy: 'Cloudy', rain: 'Rain', storm: 'Thunderstorms' };
const RAINS = { Unlikely: 'rain unlikely', Possible: 'rain possible', Likely: 'rain likely', 'Not expected': 'no rain expected', 'A little': 'a little rain' };
const RAINY = ['rain', 'storm'];
const CLOUD = 'M-44 20a19 19 0 0 1 3-37.6A30 30 0 0 1 16-27a23 23 0 0 1 30 21 13.5 13.5 0 0 1-3 26z';

const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** The sun's path over the day, with the sun where it stands when the wedding begins. */
function Sky({ at, sky }) {
  const id = useId();
  const angle = Math.PI * Math.min(0.96, Math.max(0.04, at));
  const [x, y] = [260 - 236 * Math.cos(angle), 110 - 88 * Math.sin(angle)];
  const [cx, cy] = [Math.min(450, Math.max(70, x + 24)), Math.min(80, y + 16)];
  const rainy = RAINY.includes(sky);
  const covered = rainy || sky === 'cloudy';
  return (
    <svg viewBox="0 0 520 112" aria-hidden="true">
      <defs>
        <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={x} cy={y} r="84">
          <stop offset="0" stopColor="#f7c667" stopOpacity={covered ? 0.2 : 0.4} />
          <stop offset="1" stopColor="#f7c667" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-80" y="-80" width="680" height="190" fill={`url(#${id})`} />
      <path className="wed-sky__path" d="M24 110A236 88 0 0 1 496 110" />
      <path className="wed-sky__passed" d={`M24 110A236 88 0 0 1 ${x} ${y}`} />
      <path className="wed-sky__ground" d="M0 110H520" />
      <circle className="wed-sky__sun" cx={x} cy={y} r="16" />
      {(covered || sky === 'partly') && (
        <g className="wed-sky__clouds">
          {covered && <path className="wed-sky__cloud wed-sky__cloud--far" transform={`translate(${cx + (cx > 260 ? -54 : 54)} ${cy + 3}) scale(0.46)`} d={CLOUD} />}
          <path className="wed-sky__cloud" transform={`translate(${cx} ${cy}) scale(${covered ? 0.62 : 0.5})`} d={CLOUD} />
          {rainy && <path className="wed-sky__rain" d={[-17, -4, 9, 22].map((dx) => `M${cx + dx} ${cy + 18}l-3 9`).join('')} />}
        </g>
      )}
    </svg>
  );
}

/**
 * A band as tall as the countdown, before the RSVP: what the date is usually
 * like, then the forecast once it reaches the wedding day.
 */
export default function WeddingWeather({ slug, wedding, preview }) {
  const { date, weather: frame } = wedding;
  const [weather, setWeather] = useState(); // undefined: loading, null: none to be had
  const place = frame?.place;

  useEffect(() => {
    if (!place) return undefined;
    let live = true;
    api.get(`/api/weddings/g/${encodeURIComponent(slug)}/weather`, { params: preview ? { preview: 1 } : undefined })
      .then((res) => live && setWeather(res.data.weather))
      .catch(() => live && setWeather((known) => known || null));
    return () => { live = false; };
  }, [slug, place, date, preview]);

  if (!frame) return null;
  const { sunrise, sunset } = frame;
  const first = new Date(weddingStart(wedding)).toISOString().slice(11, 16);
  const start = first === '00:00' ? '' : first;
  const at = start ? (minutes(start) - minutes(sunrise)) / (minutes(sunset) - minutes(sunrise)) : 0.5;

  const day = formatWeddingDate(date, { year: undefined });
  let title = weather === null ? 'The forecast will appear closer to the day' : 'Checking the weather…';
  let source = '';
  if (weather) {
    title = RAINY.includes(weather.sky) ? SKIES[weather.sky] : `${SKIES[weather.sky]}, ${RAINS[weather.rain]}`;
    source = weather.kind === 'usual' ? `Usual for ${day}, from NASA records` : `Forecast for ${day}, by MET Norway`;
  }

  return (
    <section className="wed-weather" id="wedding-weather" aria-label="Weather on the wedding day">
      <div className="wed-weather__layout">
        <div className="wed-weather__words" aria-live="polite">
          <p className="wed-countdown__label">Weather in {place}</p>
          <div className="wed-weather__now">
            {weather && <p className="wed-weather__high">{weather.high}°C</p>}
            <div>
              <p className="wed-weather__title">{title}</p>
              {source && <p className="wed-weather__source">{source}</p>}
            </div>
          </div>
        </div>
        <div className="wed-weather__day">
          <Sky at={at} sky={weather?.sky} />
          <dl className="wed-weather__times">
            <div><dt>Sunrise</dt><dd>{formatTimeRange(sunrise)}</dd></div>
            {start && <div className="is-start"><dt>We begin</dt><dd>{formatTimeRange(start)}</dd></div>}
            <div><dt>Sunset</dt><dd>{formatTimeRange(sunset)}</dd></div>
          </dl>
        </div>
      </div>
    </section>
  );
}
