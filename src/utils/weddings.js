// Shared by the Weddings page, the couples' pages and the CMS editor.

export const coupleNames = (w) => [w?.partnerOne, w?.partnerTwo].filter(Boolean).join(' & ');

/** "2026-08-15" -> "15 August 2026" (a calendar date, so no time zone shift). */
export function formatWeddingDate(date, options = {}) {
  if (!date) return '';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC', ...options,
  });
}

export const galleryPath = (slug) => `/weddings/${slug}`;

/** "14:30" -> "2:30 PM" */
function formatTime(time) {
  const [h, m] = time.split(':');
  return `${Number(h) % 12 || 12}:${m} ${Number(h) < 12 ? 'AM' : 'PM'}`;
}

export const formatTimeRange = (start, end) => [start, end].filter(Boolean).map(formatTime).join(' – ');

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

export const DEFAULT_HEADINGS = {
  story: 'Our Story',
  schedule: 'Order of Events',
  details: 'Wedding Details',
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
