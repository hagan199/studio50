import path from "path";
import fs from "fs/promises";
import { dataDir } from "../data/dataDir.js";
import { placeFor, placeNamed } from "./weatherPlaces.js";

// The weather on a wedding day. Forecasts only reach about nine days ahead
// (MET Norway); before that, guests see what the date is usually like, from
// ten years of records (NASA POWER). Both are free, also for businesses.
// Every place is in Ghana, where local time is UTC all year.
// Only a town's position and the dates are sent to them, never who is asking.

const DAY = 24 * 60 * 60 * 1000;
const FORECAST_DAYS = 9;
const FORECAST_FOR = 2 * 60 * 60 * 1000;
const RETRY_AFTER = 10 * 60 * 1000;
const YEARS = 10;
const DAYS_AROUND = 7; // one date alone is too few days to call usual
const RAINY_MM = 5; // these records count drizzle far too often

const cacheFile = path.join(dataDir, "private", "weather.json");
let cache; // key -> { at, value }, kept on disk so a restart needs no new requests
const running = new Map();
const failed = new Map();

async function readCache() {
  cache ??= await fs.readFile(cacheFile, "utf-8").then(JSON.parse).catch(() => ({}));
  return cache;
}

let saving = Promise.resolve();
async function remember(key, value) {
  cache[key] = { at: Date.now(), value };
  for (const [k, entry] of Object.entries(cache)) if (Date.now() - entry.at > 400 * DAY) delete cache[k];
  saving = saving.then(async () => {
    await fs.mkdir(path.dirname(cacheFile), { recursive: true });
    await fs.writeFile(`${cacheFile}.tmp`, JSON.stringify(cache));
    await fs.rename(`${cacheFile}.tmp`, cacheFile);
  }).catch((err) => console.warn("[weather] Could not save:", err.message));
  await saving;
}

/** The kept answer, else a new one. When that fails, an older answer or null. */
async function answer(key, maxAge, load) {
  const kept = (await readCache())[key];
  if (kept && Date.now() - kept.at < maxAge) return kept.value;
  if (Date.now() < (failed.get(key) || 0)) return kept?.value || null;
  if (!running.has(key)) {
    running.set(key, load(kept?.value)
      .then(async (value) => { await remember(key, value); return value; })
      .catch((err) => {
        console.warn(`[weather] ${key}:`, err.message);
        failed.set(key, Date.now() + RETRY_AFTER);
        return kept?.value || null;
      })
      .finally(() => running.delete(key)));
  }
  return running.get(key);
}

async function getJson(url, again = true) {
  const res = await fetch(url, { headers: { "User-Agent": process.env.WEATHER_USER_AGENT || "wedding-weather/1.0" }, signal: AbortSignal.timeout(40000) }).catch((err) => { if (!again) throw err; });
  if (!res) return getJson(url, false);
  if (!res.ok) throw new Error(`answered ${res.status}`);
  return res.json();
}

const daysUntil = (date) => (Date.parse(date) - Date.parse(new Date().toISOString().slice(0, 10))) / DAY;

const mean = (list) => list.reduce((sum, v) => sum + v, 0) / list.length;

// ── Usual weather ────────────────────────────────────────────

async function loadUsual(place, date) {
  const last = new Date().getUTCFullYear() - 1;
  const query = new URLSearchParams({
    parameters: "T2M_MAX,T2M_MIN,PRECTOTCORR,CLOUD_AMT,WS10M", community: "RE", format: "JSON",
    latitude: place.lat, longitude: place.lon, start: `${last - YEARS + 1}0101`, end: `${last}1231`,
  });
  const { T2M_MAX, T2M_MIN, PRECTOTCORR, CLOUD_AMT, WS10M } = (await getJson(`https://power.larc.nasa.gov/api/temporal/daily/point?${query}`)).properties.parameter;

  const days = [];
  for (let year = last - YEARS + 1; year <= last; year += 1) {
    const middle = Date.parse(`${year}-${date.slice(5) === "02-29" ? "02-28" : date.slice(5)}T00:00:00Z`);
    for (let i = -DAYS_AROUND; i <= DAYS_AROUND; i += 1) {
      const key = new Date(middle + i * DAY).toISOString().slice(0, 10).replaceAll("-", "");
      const day = [T2M_MAX, T2M_MIN, PRECTOTCORR, CLOUD_AMT, WS10M].map((values) => values[key]);
      if (day.every((v) => Number.isFinite(v) && v > -900)) days.push(day); // -999 is a gap
    }
  }
  if (days.length < 60) throw new Error("too few records");
  const [high, low, , cloud, wind] = [0, 1, 2, 3, 4].map((i) => mean(days.map((d) => d[i])));
  const rainy = days.filter((d) => d[2] >= RAINY_MM).length / days.length;
  let sky = "clear";
  if (rainy >= 0.45) sky = "rain";
  else if (cloud >= 75) sky = "cloudy";
  else if (cloud >= 30) sky = "partly";
  return { high: Math.round(high), low: Math.round(low), rain: rainy >= 0.45 ? "Likely" : rainy >= 0.15 ? "Possible" : "Unlikely", wind: Math.round(wind * 3.6), sky };
}

// ── Forecast ─────────────────────────────────────────────────

function skyOf(symbol = "") {
  if (symbol.includes("thunder")) return "storm";
  if (symbol.includes("rain")) return "rain";
  if (symbol.startsWith("clearsky")) return "clear";
  if (/^(fair|partlycloudy)/.test(symbol)) return "partly";
  return "cloudy";
}

async function loadForecast(place, date, before) {
  const { properties } = await getJson(`https://api.met.no/weatherapi/locationforecast/2.0/complete?lat=${place.lat}&lon=${place.lon}`);
  const hours = properties.timeseries.filter((h) => h.time.startsWith(date)).map(({ time, data }) => ({ hour: Number(time.slice(11, 13)), data }));
  // Part of a day says too little, unless it is what remains of today.
  const today = daysUntil(date) === 0;
  if (!hours.length || (!today && !hours.some((h) => h.hour >= 9 && h.hour <= 16))) throw new Error("the forecast does not cover the day yet");

  const temps = hours.flatMap(({ hour, data }) => {
    const next = hour <= 18 ? data.next_6_hours?.details : null;
    return [data.instant.details.air_temperature, next?.air_temperature_max, next?.air_temperature_min].filter(Number.isFinite);
  });
  const main = hours.reduce((best, h) => (Math.abs(h.hour - 12) < Math.abs(best.hour - 12) ? h : best));
  // Rain by day and evening, without counting an hour twice.
  let rain = 0;
  let known = -1;
  for (const { hour, data } of hours) {
    if (hour < known) continue;
    const [step, length] = data.next_1_hours ? [data.next_1_hours, 1] : [data.next_6_hours, 6];
    if (hour >= 6 && step?.details?.precipitation_amount) rain += step.details.precipitation_amount;
    known = hour + length;
  }
  const result = {
    high: Math.round(Math.max(...temps)),
    low: Math.round(Math.min(...temps)),
    rain: rain >= 3 ? "Likely" : rain >= 0.5 ? "A little" : "Not expected",
    wind: Math.round(Math.max(...hours.map((h) => h.data.instant.details.wind_speed)) * 3.6),
    sky: skyOf((main.data.next_6_hours || main.data.next_1_hours || main.data.next_12_hours)?.summary?.symbol_code),
  };
  // On the day itself the morning is already gone from the forecast.
  return today && before ? { ...result, high: Math.max(result.high, before.high), low: Math.min(result.low, before.low) } : result;
}

// ── Sun ──────────────────────────────────────────────────────

/** Sunrise and sunset as "HH:MM". */
function sunTimes({ lat, lon }, date) {
  const noon = Date.parse(`${date}T12:00:00Z`);
  const yearStart = Date.parse(`${date.slice(0, 4)}-01-01T00:00:00Z`);
  const g = ((2 * Math.PI) / 365) * Math.floor((noon - yearStart) / DAY);
  const equation = 229.18 * (0.000075 + 0.001868 * Math.cos(g) - 0.032077 * Math.sin(g) - 0.014615 * Math.cos(2 * g) - 0.040849 * Math.sin(2 * g));
  const tilt = 0.006918 - 0.399912 * Math.cos(g) + 0.070257 * Math.sin(g) - 0.006758 * Math.cos(2 * g) + 0.000907 * Math.sin(2 * g) - 0.002697 * Math.cos(3 * g) + 0.00148 * Math.sin(3 * g);
  const rad = Math.PI / 180;
  const cos = Math.cos(90.833 * rad) / (Math.cos(lat * rad) * Math.cos(tilt)) - Math.tan(lat * rad) * Math.tan(tilt);
  const half = Math.acos(cos) / rad;
  const clock = (minutes) => new Date(noon - DAY / 2 + minutes * 60000).toISOString().slice(11, 16);
  return { sunrise: clock(720 - 4 * (lon + half) - equation), sunset: clock(720 - 4 * (lon - half) - equation) };
}

// ── For a wedding ────────────────────────────────────────────

/** The town used: the studio's choice, else one named in the addresses. */
export const weatherPlace = (g) => placeNamed(g.weatherPlace) || placeFor(g);

/** What the page can show at once, or null when there is no weather to show. */
export function weatherFrame(g) {
  const place = g.showWeather && g.date ? weatherPlace(g) : null;
  if (!place || daysUntil(g.date) < 0) return null;
  return { place: place.name, ...sunTimes(place, g.date) };
}

/** { kind: "forecast" | "usual", high, low, … }, or null when it cannot be had. */
export async function weddingWeather(g) {
  if (!weatherFrame(g)) return null;
  const place = weatherPlace(g);
  if (daysUntil(g.date) <= FORECAST_DAYS) {
    const forecast = await answer(`forecast ${place.name} ${g.date}`, FORECAST_FOR, (before) => loadForecast(place, g.date, before));
    if (forecast) return { kind: "forecast", ...forecast };
  }
  const usual = await answer(`usual ${place.name} ${g.date.slice(5)}`, 300 * DAY, () => loadUsual(place, g.date));
  return usual && { kind: "usual", ...usual };
}
