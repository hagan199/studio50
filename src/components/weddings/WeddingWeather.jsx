import { useEffect, useId, useState } from 'react';
import api from '../../utils/api';
import { formatTimeRange, formatWeddingDate, sectionHeading, weddingStart } from '../../utils/weddings';

const SKIES = { clear: 'Sunny', partly: 'Sun and clouds', cloudy: 'Cloudy', rain: 'Rain', storm: 'Thunderstorms' };
const RAINY = ['rain', 'storm'];

const windWord = (speed) => (speed < 15 ? 'Light' : speed < 35 ? 'Breezy' : 'Strong');

function tip({ high, low, rain, sky }) {
  if (RAINY.includes(sky) || rain === 'Likely') return 'Bring an umbrella, just in case.';
  if (high >= 29) return 'Light, breathable fabrics will be comfortable.';
  return low <= 21 ? 'It can feel cool early and late, so bring a light layer.' : '';
}

const minutes = (time) => Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

const CLOUD = 'M-44 20a19 19 0 0 1 3-37.6A30 30 0 0 1 16-27a23 23 0 0 1 30 21 13.5 13.5 0 0 1-3 26z';

/** The sun's path over the day, with the sun where it stands when the wedding begins. */
function Sky({ at, sky }) {
  const id = useId();
  const angle = Math.PI * Math.min(0.97, Math.max(0.03, at));
  const [x, y] = [260 - 220 * Math.cos(angle), 216 - 176 * Math.sin(angle)];
  const [cx, cy] = [Math.min(410, Math.max(110, x + 40)), Math.min(150, Math.max(66, y + 28))];
  const rainy = RAINY.includes(sky);
  const covered = rainy || sky === 'cloudy';
  return (
    <svg viewBox="0 0 520 224" aria-hidden="true">
      <defs>
        <radialGradient id={id} gradientUnits="userSpaceOnUse" cx={x} cy={y} r="150">
          <stop offset="0" stopColor="#f7c667" stopOpacity={covered ? 0.2 : 0.42} />
          <stop offset="1" stopColor="#f7c667" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect x="-120" y="-120" width="760" height="336" fill={`url(#${id})`} />
      <path className="wed-sky__path" d="M40 216A220 176 0 0 1 480 216" />
      <path className="wed-sky__passed" d={`M40 216A220 176 0 0 1 ${x} ${y}`} />
      <path className="wed-sky__ground" d="M0 216H520" />
      <circle className="wed-sky__sun" cx={x} cy={y} r="25" />
      {(covered || sky === 'partly') && (
        <g className="wed-sky__clouds">
          {covered && <path className="wed-sky__cloud wed-sky__cloud--far" transform={`translate(${cx + (cx > 260 ? -92 : 88)} ${cy + 6}) scale(0.8)`} d={CLOUD} />}
          <path className="wed-sky__cloud" transform={`translate(${cx} ${cy}) scale(${covered ? 1 : 0.78})`} d={CLOUD} />
          {rainy && <path className="wed-sky__rain" d={[-28, -8, 12, 32].map((dx, i) => `M${cx + dx} ${cy + 30 + (i % 2) * 7}l-6 17`).join('')} />}
          {sky === 'storm' && <path className="wed-sky__bolt" d={`M${cx + 4} ${cy + 6}l-14 24h11l-5 20 19-27h-12l7-17z`} />}
        </g>
      )}
    </svg>
  );
}

/**
 * Between the schedule and the RSVP: what the date is usually like, then the
 * forecast once it reaches the wedding day. `wedding.weather` is there at once,
 * so the page keeps its height while the rest is on its way.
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
  const usual = weather?.kind === 'usual';

  let about = `Checking the weather in ${place}…`;
  if (weather === null) about = `The forecast for ${place} will appear here closer to the day.`;
  else if (usual) about = `What ${day} is usually like in ${place}. The forecast takes its place about nine days before the wedding.`;
  else if (weather) about = `The forecast for ${place} on ${formatWeddingDate(date, { weekday: 'long', year: undefined })}.`;

  const facts = weather && { Coolest: `${weather.low}°C`, Rain: weather.rain, Wind: windWord(weather.wind) };

  return (
    <section className="wed-weather" id="wedding-weather">
      <div className="grad-container wed-weather__layout">
        <div className="wed-weather__words" data-animate="fade-up">
          <span className="grad-header__label">Weather</span>
          <h2 className="grad-header__title">{sectionHeading(wedding, 'weather')}</h2>
          <div className="wed-weather__now" aria-live="polite">
            {weather && (
              <p className="wed-weather__main">
                <span className="wed-weather__high">{weather.high}°<small>C</small></span>
                <span className="wed-weather__sky">{SKIES[weather.sky]}</span>
              </p>
            )}
            <p className="wed-weather__about">{about} {weather && tip(weather)}</p>
          </div>
        </div>
        <div className="wed-weather__day" data-animate="fade-up">
          <Sky at={at} sky={weather?.sky} />
          <dl className="wed-weather__times">
            <div><dt>Sunrise</dt><dd>{formatTimeRange(sunrise)}</dd></div>
            {start && <div className="is-start"><dt>We begin</dt><dd>{formatTimeRange(start)}</dd></div>}
            <div><dt>Sunset</dt><dd>{formatTimeRange(sunset)}</dd></div>
          </dl>
        </div>
        {weather !== null && (
          <dl className="wed-weather__facts">
            {['Coolest', 'Rain', 'Wind'].map((name) => <div key={name}><dt>{name}</dt><dd>{facts?.[name] || '–'}</dd></div>)}
          </dl>
        )}
        {weather && <p className="wed-weather__source">{usual ? 'From ten years of NASA POWER records' : 'Forecast: MET Norway'}</p>}
      </div>
    </section>
  );
}
