import { useMemo, useState } from 'react';
import useScrollAnimation from '../../hooks/useScrollAnimation';
import GradSectionHeader from '../graduation/GradSectionHeader';
import Lightbox from '../graduation/Lightbox';
import { DownloadIcon } from '../graduation/icons';
import { coupleNames, formatWeddingDate } from '../../utils/weddings';
import { formatBytes } from '../../utils/imageUpload';
import { safeHref } from '../../utils/media';
import WeddingHero from './WeddingHero';

const ALL = '__all__';
const paragraphs = (text = '') => text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);

const formatSize = (bytes) => (bytes >= 1e9 ? `${(bytes / 1e9).toFixed(1)} GB` : formatBytes(bytes));

/** The couple's unlocked page: welcome, story, details and photographs. */
export default function GalleryView({ wedding, onDownload, onImageError, onLeave, downloadError }) {
  const [filter, setFilter] = useState(ALL);
  const [openIndex, setOpenIndex] = useState(null);
  const { photos, collections, details, downloadParts } = wedding;
  // View links are renewed while the page is open; only animate on first show.
  const ref = useScrollAnimation([]);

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

  const story = paragraphs(wedding.story);
  const names = coupleNames(wedding);

  return (
    <div ref={ref}>
      <WeddingHero
        compact
        hero={{
          label: [formatWeddingDate(wedding.date), wedding.location].filter(Boolean).join(' · '),
          headline: names,
          subheadline: wedding.intro,
          imageUrl: wedding.coverUrl || photos[0]?.previewUrl,
        }}
      >
        {wedding.hashtag && <p className="wed-hashtag">{wedding.hashtag}</p>}
        {photos.length > 0 && (
          <div className="hero-buttons">
            <a href="#wedding-photos" className="button hero-btn primary"><span>View Photographs</span></a>
          </div>
        )}
      </WeddingHero>

      {story.length > 0 && (
        <section className="grad-section wed-story">
          <div className="wed-story__inner">
            <GradSectionHeader label="Our Story" heading={names} />
            {story.map((p, i) => <p key={i} className="wed-prewrap" data-animate="fade-up">{p}</p>)}
          </div>
        </section>
      )}

      {details.length > 0 && (
        <section className="grad-section wed-details">
          <div className="grad-container">
            <GradSectionHeader label="The Day" heading="Wedding Details" />
            <div className="wed-details__grid">
              {details.map((d) => {
                const href = safeHref(d.linkUrl);
                return (
                  <div key={d.id} className="wed-detail" data-animate="fade-up">
                    {d.title && <h3 className="wed-detail__title">{d.title}</h3>}
                    {d.text && <p className="wed-detail__text wed-prewrap">{d.text}</p>}
                    {href && <a href={href} className="wed-detail__link" target="_blank" rel="noopener noreferrer">{d.linkLabel || 'Open link'} ↗</a>}
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      )}

      <section className="grad-section grad-photos" id="wedding-photos">
        <div className="grad-container">
          <GradSectionHeader
            label="Gallery"
            heading="The Photographs"
            description={photos.length
              ? `${photos.length} photograph${photos.length === 1 ? '' : 's'}, ready to view and download in full resolution.`
              : 'The photographs are on their way. Please check back soon.'}
          >
            {photos.length > 0 && (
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
                  <button type="button" className="wed-photo__download" onClick={() => onDownload({ photoId: photo.id })} aria-label={`Download ${label}`}>
                    <DownloadIcon width={16} height={16} />
                  </button>
                </div>
              );
            })}
          </div>

          <p className="wed-leave">
            On a shared device? <button type="button" onClick={onLeave}>Close this gallery</button>
          </p>
        </div>
      </section>

      <Lightbox
        items={lightboxItems}
        index={openIndex}
        onChange={setOpenIndex}
        onClose={() => setOpenIndex(null)}
        renderActions={(item) => (
          <button type="button" className="lightbox__btn" onClick={() => onDownload({ photoId: item.id })} aria-label="Download full resolution">
            <DownloadIcon />
          </button>
        )}
      />
      {downloadError && <div className="wed-toast" role="alert">{downloadError}</div>}
    </div>
  );
}
