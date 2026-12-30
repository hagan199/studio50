import { useEffect, useMemo, useRef, useState } from 'react';
import useScrollAnimation from '../../hooks/useScrollAnimation';
import GradSectionHeader from '../graduation/GradSectionHeader';
import Lightbox from '../graduation/Lightbox';
import { DownloadIcon } from '../graduation/icons';
import { coupleNames, dayTimes, formatWeddingDate, sectionHeading } from '../../utils/weddings';
import { formatBytes } from '../../utils/imageUpload';
import InlineText from '../ui/InlineText';
import LoveStory from './LoveStory';
import PasswordForm from './PasswordForm';
import { ComingSoon, WeddingSchedule } from './WeddingEvent';
import SchedulePictures from './SchedulePictures';
import WeddingCountdown from './WeddingCountdown';
import WeddingHero from './WeddingHero';
import WeddingNav from './WeddingNav';
import WeddingRsvp from './WeddingRsvp';
import WeddingVideos from './WeddingVideos';
import WeddingWeather from './WeddingWeather';

const ALL = '__all__';

const formatSize = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : formatBytes(bytes));

/**
 * A couple's page: the cover, their own menu, then every part of it in the
 * menu's order. Pressing a name in the menu scrolls to that part.
 * Visitors without the password see what the studio made public; `unlocked`
 * adds the rest, including downloads.
 */
export default function GalleryView({ slug, view, wedding, onDownload, onImageError, onLeave, onUnlock, downloadError, preview }) {
  const [filter, setFilter] = useState(ALL);
  const [openIndex, setOpenIndex] = useState(null);
  const { photos, collections, downloadParts, unlocked, mediaLocked } = wedding;
  // View links are renewed while the page is open; only animate on first show
  // and when the password reveals more.
  const ref = useScrollAnimation([unlocked]);

  const usedCollections = useMemo(() => {
    const used = new Set(photos.map((p) => p.collectionId));
    return collections.filter((c) => used.has(c.id));
  }, [photos, collections]);
  // The chosen album can disappear if the studio rearranges the gallery meanwhile.
  const active = usedCollections.some((c) => c.id === filter) ? filter : ALL;
  const visible = active === ALL ? photos : photos.filter((p) => p.collectionId === active);
  const lightboxItems = useMemo(
    () => visible.map((p) => ({ id: p.id, url: p.previewUrl, caption: p.caption })),
    [visible]
  );

  const names = coupleNames(wedding);
  const count = `${photos.length} photograph${photos.length === 1 ? '' : 's'}`;
  let description = 'The photographs are on their way. Please check back soon.';
  if (mediaLocked) description = 'The photographs and films are private to the couple and their guests.';
  else if (photos.length) description = unlocked ? `${count}, ready to view and download in full resolution.` : count;

  // The essentials, on the cover itself: when and where, then the rest.
  const shown = (list) => list.filter(([, fact]) => fact);
  const facts = shown([
    ['date', formatWeddingDate(wedding.date)],
    ['time', dayTimes(wedding)],
    ['venue', wedding.venue !== wedding.location && wedding.venue],
    ['location', wedding.location],
  ]);
  const extras = shown([
    ['dress', wedding.dressCode && <>Dress code: <InlineText text={wedding.dressCode} /></>],
    ['hashtag', wedding.hashtag],
  ]);
  // A shared link to one part opens the page there.
  const content = useRef(null);
  const show = (key, behavior = 'smooth') => {
    if (!key) window.scrollTo({ top: 0, behavior });
    else content.current.querySelector(`#part-${key}`).scrollIntoView({ block: 'start', behavior });
  };
  useEffect(() => {
    if (!view) return undefined;
    show(view, 'instant');
    // The rest of the page is still loading and may be too short to scroll yet.
    const timers = [250, 900].map((ms) => setTimeout(() => show(view, 'instant'), ms));
    const stop = () => timers.forEach(clearTimeout);
    const touched = ['wheel', 'touchstart', 'keydown', 'pointerdown'];
    touched.forEach((name) => window.addEventListener(name, stop, { passive: true, once: true }));
    return () => {
      stop();
      touched.forEach((name) => window.removeEventListener(name, stop));
    };
  }, []);

  return (
    <div className="wed-open">
      <WeddingHero
        couple
        hero={{
          headline: names,
          subheadline: wedding.intro,
          slides: wedding.covers,
          imageUrl: photos[0]?.previewUrl,
        }}
      >
        {facts.length > 0 && <ul className="wed-facts wed-facts--main">{facts.map(([key, fact]) => <li key={key} className={wedding.bold?.[key] ? 'is-bold' : undefined}>{fact}</li>)}</ul>}
        {extras.length > 0 && <ul className="wed-facts">{extras.map(([key, fact]) => <li key={key}>{fact}</li>)}</ul>}
      </WeddingHero>
      <WeddingNav slug={slug} onSelect={show} />

      <div ref={(el) => { content.current = el; ref.current = el; }}>
      <WeddingCountdown wedding={wedding} />
      <div id="part-story" data-part="story" className="wed-part">
        {wedding.story.trim()
          ? <LoveStory label={names} heading={sectionHeading(wedding, 'story')} text={wedding.story} />
          : <ComingSoon label={names} heading={sectionHeading(wedding, 'story')} text="Our story is on its way. Please check back soon." />}
      </div>
      <div id="part-schedule" data-part="schedule" className="wed-part">
        <WeddingSchedule wedding={wedding} />
        <SchedulePictures pictures={wedding.scheduleImages} onImageError={onImageError} />
        <WeddingWeather slug={slug} wedding={wedding} preview={preview} />
      </div>
      <div id="part-rsvp" data-part="rsvp" className="wed-part"><WeddingRsvp wedding={wedding} preview={preview} onImageError={onImageError} /></div>
      {/* The films lead into the photographs; the menu goes to the photographs. */}
      <div data-part="photos"><WeddingVideos wedding={wedding} onDownload={onDownload} onExpired={onImageError} /></div>
      <div id="part-photos" data-part="photos" className="wed-part">
      <section className="grad-section grad-photos" id="wedding-photos">
        <div className="grad-container">
          <GradSectionHeader
            label="Gallery"
            heading={sectionHeading(wedding, 'photos')}
            description={description}
          >
            {mediaLocked && <PasswordForm light label="Enter the password the couple gave you" buttonText="View" onUnlock={onUnlock} />}
            {downloadParts.length > 0 && (
              <div className="wed-download-all">
                {downloadParts.map((part, i) => (
                  <button key={i} type="button" className="button black" onClick={() => onDownload({ part: i })}>
                    <DownloadIcon />
                    <span>
                      {downloadParts.length > 1 ? `Download part ${i + 1} of ${downloadParts.length}` : 'Download all'}
                      <small> ({formatSize(part.bytes)})</small>
                    </span>
                  </button>
                ))}
              </div>
            )}
          </GradSectionHeader>

          {usedCollections.length > 0 && (
            <div className="grad-filters" role="group" aria-label="Filter photographs by album">
              {[{ id: ALL, name: 'All' }, ...usedCollections].map((c) => (
                <button key={c.id} type="button" className={`grad-filter${active === c.id ? ' is-active' : ''}`} aria-pressed={active === c.id} onClick={() => setFilter(c.id)}>
                  {c.name}
                </button>
              ))}
            </div>
          )}

          <div className="grad-masonry">
            {visible.map((photo, i) => {
              const label = photo.caption || `photograph ${i + 1}`;
              return (
                <div key={photo.id} className="grad-masonry__item wed-photo">
                  <button type="button" className="wed-photo__open" onClick={() => setOpenIndex(i)} aria-label={`Open ${label}`}>
                    <img
                      src={photo.thumbUrl}
                      alt={photo.caption}
                      width={photo.width || undefined}
                      height={photo.height || undefined}
                      loading="lazy"
                      decoding="async"
                      ref={(el) => { if (el?.complete) el.classList.add('is-loaded'); }}
                      onLoad={(e) => e.currentTarget.classList.add('is-loaded')}
                      onError={onImageError}
                    />
                    {photo.caption && <span className="grad-masonry__caption">{photo.caption}</span>}
                  </button>
                  {unlocked && (
                    <button type="button" className="wed-photo__download" onClick={() => onDownload({ photoId: photo.id })} aria-label={`Download ${label}`}>
                      <DownloadIcon width={16} height={16} />
                    </button>
                  )}
                </div>
              );
            })}
          </div>

          {unlocked && (
            <p className="wed-leave">
              On a shared device? <button type="button" onClick={onLeave}>Close this gallery</button>
            </p>
          )}
          {!unlocked && !mediaLocked && photos.length > 0 && (
            <details className="wed-guest">
              <summary>Were you a guest? Download the full-resolution files</summary>
              <PasswordForm light label="Enter the password the couple gave you" buttonText="Unlock" onUnlock={onUnlock} />
            </details>
          )}
        </div>
      </section>
      </div>
      </div>

      <Lightbox
        items={lightboxItems}
        index={openIndex}
        onChange={setOpenIndex}
        onClose={() => setOpenIndex(null)}
        renderActions={unlocked ? (item) => (
          <button type="button" className="lightbox__btn" onClick={() => onDownload({ photoId: item.id })} aria-label="Download full resolution">
            <DownloadIcon />
          </button>
        ) : undefined}
      />
      {downloadError && <div className="wed-toast" role="alert">{downloadError}</div>}
    </div>
  );
}
