// Shared by the Weddings page, the couples' pages and the CMS editor.
import { hasMarks } from './richText';

export const coupleNames = (w) => [w?.partnerOne, w?.partnerTwo].filter(Boolean).join(' & ');

/** "2026-08-15" -> "15 August 2026" (a calendar date, so no time zone shift). */
export function formatWeddingDate(date, options = {}) {
  if (!date) return '';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC', ...options,
  });
}

export const galleryPath = (slug) => `/weddings/${slug}`;

/** The parts of a couple's page, from top to bottom: [address, name in their menu]. */
export const VIEWS = [['', 'Welcome'], ['story', 'Our Love Story'], ['schedule', 'Schedule'], ['rsvp', 'RSVP'], ['photos', 'Photographs']];
export const viewPath = (slug, view) => galleryPath(slug) + (view ? `/${view}` : '');

/** "14:30" -> "2:30 PM" */
function formatTime(time) {
  const [h, m] = time.split(':');
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'AM' : 'PM'}`;
}

export const formatTimeRange = (start, end) => [start, end].filter(Boolean).map(formatTime).join(' – ');

/** "10:00 AM – 4:00 PM": the wedding's own time, else that of the day's events. */
export function dayTimes({ date, startTime, endTime, events }) {
  if (startTime) return formatTimeRange(startTime, endTime);
  const day = events.filter((e) => e.startTime && (!e.date || e.date === date));
  const start = day.map((e) => e.startTime).sort()[0];
  const end = day.map((e) => e.endTime || e.startTime).sort().at(-1);
  return start ? formatTimeRange(start, end > start ? end : '') : '';
}

/** Events grouped by day and put in time order; those without a time come last. */
export function scheduleDays({ events = [], date }) {
  const days = new Map();
  for (const event of events) {
    if (!event.title && !event.startTime && !event.description && !event.venue) continue;
    const day = event.date || date || '';
    if (!days.has(day)) days.set(day, []);
    days.get(day).push(event);
  }
  const time = (e) => e.startTime || '99:99';
  return [...days]
    .sort(([a], [b]) => (a || '9').localeCompare(b || '9'))
    .map(([day, list]) => ({ date: day, events: [...list].sort((a, b) => time(a).localeCompare(time(b))) }));
}

/** The studio's own map link, else a Google Maps search for the address. */
export function mapHref({ mapUrl, venue, address }) {
  if (/^https?:\/\//i.test(mapUrl || '')) return mapUrl;
  if (mapUrl && !/^[a-z][a-z0-9+.-]*:/i.test(mapUrl)) return `https://${mapUrl}`;
  const query = [venue, address].filter(Boolean).join(', ');
  return query ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(query)}` : '';
}

/**
 * When the countdown ends: the wedding's start time, else the first event on
 * that day, else the start of it. Times are read as Ghana time (UTC), wherever the guest is.
 */
export function weddingStart({ date, startTime, events = [] }) {
  if (!date) return null;
  if (startTime) return new Date(`${date}T${startTime}:00Z`).getTime();
  const times = events.filter((e) => e.startTime && (!e.date || e.date === date)).map((e) => e.startTime).sort();
  return new Date(`${date}T${times[0] || '00:00'}:00Z`).getTime();
}

/**
 * Digits for a wa.me link, from a number typed any usual way or a pasted link:
 * "050 134 5492", "+233 50 134 5492", "https://wa.me/233501345492".
 * Local numbers are taken as Ghanaian. "" when it cannot be a phone number.
 */
export function whatsappNumber(raw) {
  const typed = String(raw || '').trim();
  let digits = typed.replace(/\?.*$/, '').replace(/\D/g, '');
  if (digits.startsWith('00')) digits = digits.slice(2);
  else if (/^0\d{9}$/.test(digits)) digits = `233${digits.slice(1)}`;
  else if (/^\d{9}$/.test(digits) && !typed.startsWith('+')) digits = `233${digits}`;
  digits = digits.replace(/^2330(\d{9})$/, '233$1');
  return /^[1-9]\d{9,14}$/.test(digits) ? digits : '';
}

export function rsvpLink(contact, wedding) {
  const number = whatsappNumber(contact.whatsapp || contact.phone);
  if (!number) return '';
  const day = wedding.date ? ` on ${formatWeddingDate(wedding.date)}` : '';
  const text = `Hello${contact.name ? ` ${contact.name}` : ''}, I would like to RSVP for ${coupleNames(wedding)}’s wedding${day}.`;
  return `https://wa.me/${number}?text=${encodeURIComponent(text)}`;
}

/**
 * Stories are often pasted as one long block. Break those into paragraphs of a
 * few sentences each so they can be read; paragraphs already typed are kept.
 */
export function storyText(text) {
  return String(text || '').split('\n').map((line) => {
    // Never cut through words that are formatted together.
    if (line.length < 450 || hasMarks(line)) return line;
    const sentences = line.match(/[^.!?…]+(?:[.!?…]+["”’)]*\s*|$)/g) || [line];
    const paragraphs = [''];
    sentences.forEach((sentence, i) => {
      paragraphs[paragraphs.length - 1] += sentence;
      const next = sentences[i + 1];
      const rest = sentences.slice(i + 1).join('').length;
      // Not after "Dr." or "St.", nor where the next words don't start a sentence.
      const ends = /\s$/.test(sentence) && !/(^|\s)[A-Z][a-z]{0,3}\.\s*$/.test(sentence) && /^["“‘'(]*[A-Z]/.test(next || '');
      if (ends && paragraphs.at(-1).length >= 220 && rest >= 120) paragraphs.push('');
    });
    return paragraphs.map((p) => p.trim()).join('\n\n');
  }).join('\n');
}

export const DEFAULT_HEADINGS = {
  story: 'Our Love Story',
  schedule: 'Order of Events',
  details: 'Good to Know',
  weather: 'The Weather on Our Day',
  rsvp: 'Will you celebrate with us?',
  videos: 'Wedding Films',
  photos: 'The Photographs',
};
export const sectionHeading = (wedding, key) => wedding.headings?.[key] || DEFAULT_HEADINGS[key];

/** Player address for a YouTube or Vimeo link ("" for anything else). */
export function videoEmbedUrl(link) {
  let url;
  try {
    url = new URL(link);
  } catch {
    return '';
  }
  const host = url.hostname.replace(/^(www|m)\./, '');
  const path = url.pathname.split('/').filter(Boolean);
  if (host === 'youtu.be' || host === 'youtube.com' || host === 'youtube-nocookie.com') {
    const id = host === 'youtu.be' ? path[0] : url.searchParams.get('v') || (['embed', 'shorts', 'live'].includes(path[0]) ? path[1] : '');
    return /^[\w-]{11}$/.test(id || '') ? `https://www.youtube-nocookie.com/embed/${id}?rel=0` : '';
  }
  if (host === 'vimeo.com' || host === 'player.vimeo.com') {
    const at = path.findIndex((part) => /^\d+$/.test(part));
    if (at < 0) return '';
    // Unlisted Vimeo videos carry a second code that the player needs.
    const hash = url.searchParams.get('h') || path[at + 1] || '';
    return `https://player.vimeo.com/video/${path[at]}${/^[0-9a-f]+$/i.test(hash) ? `?h=${hash}` : ''}`;
  }
  return '';
}
