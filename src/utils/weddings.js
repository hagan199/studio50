// Shared by the Weddings page, the private galleries and the CMS editor.

export const coupleNames = (w) => [w?.partnerOne, w?.partnerTwo].filter(Boolean).join(' & ');

/** "2026-08-15" -> "15 August 2026" (a calendar date, so no time zone shift). */
export function formatWeddingDate(date) {
  if (!date) return '';
  return new Date(`${date}T00:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC',
  });
}

export const galleryPath = (slug) => `/weddings/${slug}`;
