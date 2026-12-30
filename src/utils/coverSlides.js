/**
 * Cover slides: { id, url, video, x, y, zoom, phone }; `video` marks a clip. x and y say which part stays
 * in view (percent), zoom enlarges it. `phone` holds the same three for narrow
 * screens; without it, phones use the computer position.
 */
export const MAX_SLIDES = 10;
export const MAX_ZOOM = 3;

const place = (p) => ({ x: p?.x ?? 50, y: p?.y ?? 50, zoom: p?.zoom ?? 1 });
export const slidePlace = (slide, device) => place((device === 'phone' && slide.phone) || slide);

/** CSS variables read by .cover-img (WeddingHero.css). */
export function slideStyle(slide) {
  const [wide, phone] = [slidePlace(slide), slidePlace(slide, 'phone')];
  return {
    '--x': `${wide.x}%`, '--y': `${wide.y}%`, '--zoom': wide.zoom,
    '--phone-x': `${phone.x}%`, '--phone-y': `${phone.y}%`, '--phone-zoom': phone.zoom,
  };
}

/** What stands in for the slideshow where only a picture fits. */
export const firstPicture = (slides) => slides.find((s) => !s.video)?.url || '';

/** The Weddings page cover: its slides, else the single picture used before. */
export function heroSlides(hero) {
  if (hero?.slides?.length) return hero.slides;
  return hero?.imageUrl ? [{ id: 'first', url: hero.imageUrl }] : [];
}

/** Moving a picture by `pixels` in a frame changes its percentage by this much. */
export function dragBy(percent, pixels, imageSize, frameSize) {
  const spare = imageSize - frameSize;
  if (spare < 1) return percent;
  return Math.min(100, Math.max(0, percent - (pixels / spare) * 100));
}
