import { useMemo, useState } from 'react';
import useScrollAnimation from '../../hooks/useScrollAnimation';
import GradSectionHeader from '../graduation/GradSectionHeader';
import Lightbox from '../graduation/Lightbox';
import { DownloadIcon } from '../graduation/icons';
import { coupleNames, dayTimes, formatWeddingDate, scheduleDays, sectionHeading, weddingStart } from '../../utils/weddings';
import { formatBytes } from '../../utils/imageUpload';
import FormattedText from '../ui/FormattedText';
import PasswordForm from './PasswordForm';
import { WeddingDetails, WeddingSchedule } from './WeddingEvent';
import WeddingCountdown from './WeddingCountdown';
import WeddingHero from './WeddingHero';
import WeddingRsvp from './WeddingRsvp';
import WeddingVideos from './WeddingVideos';

const ALL = '__all__';

const formatSize = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : formatBytes(bytes));

/**
 * A couple's page: cover, countdown, story, when and where, schedule, RSVP,
 * films and photographs.
 * Visitors without the password see what the studio made public; `unlocked`
 * adds the rest, including downloads.
 */
export default function GalleryView({ wedding, onDownload, onImageError, onLeave, onUnlock, downloadError, preview }) {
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

  const upcoming = weddingStart(wedding) > Date.now();
  // The essentials, on the cover itself; the full details are further down.
  const facts = [
    dayTimes(wedding),
    wedding.venue !== wedding.location && wedding.venue,
    wedding.dressCode && `Dress code: ${wedding.dressCode}`,
    wedding.hashtag,
  ].filter(Boolean);
  const buttons = [
    wedding.contacts.length > 0 && upcoming && ['#rsvp', 'RSVP'],
    (photos.length > 0 || mediaLocked) && ['#wedding-photos', 'View Photographs'],
    (wedding.date || wedding.venue || wedding.address || wedding.mapUrl) && ['#wedding-details', 'When & Where'],
    scheduleDays(wedding).length > 0 && ['#wedding-schedule', 'Order of Events'],
  ].filter(Boolean);

  return (
    <div ref={ref}>
      <WeddingHero
        couple
        hero={{
          label: [formatWeddingDate(wedding.date), wedding.location].filter(Boolean).join(' · '),
          headline: names,
          subheadline: wedding.intro,
          imageUrl: wedding.coverUrl || photos[0]?.previewUrl,
        }}
      >
        {facts.length > 0 && <ul className="wed-facts">{facts.map((fact) => <li key={fact}>{fact}</li>)}</ul>}
        <div className="hero-buttons">
          {buttons.map(([href, text], i) => (
            <a key={href} href={href} className={`button hero-btn ${i ? 'secondary' : 'primary'}`}><span>{text}</span></a>
          ))}
        </div>
      </WeddingHero>

      <WeddingCountdown wedding={wedding} />
      {wedding.story.trim() && (
        <section className="grad-section wed-story">
          <div className="wed-story__inner">
            <GradSectionHeader label={names} heading={sectionHeading(wedding, 'story')} />
            <div data-animate="fade-up"><FormattedText text={wedding.story} justify /></div>
          </div>
        </section>
      )}
      <WeddingDetails wedding={wedding} />
      <WeddingSchedule wedding={wedding} />
      <WeddingRsvp wedding={wedding} preview={preview} onImageError={onImageError} />
      <WeddingVideos wedding={wedding} onDownload={onDownload} onExpired={onImageError} />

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
