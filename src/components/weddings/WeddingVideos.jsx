import { useEffect, useRef, useState } from 'react';
import GradSectionHeader from '../graduation/GradSectionHeader';
import { DownloadIcon } from '../graduation/icons';
import { sectionHeading, videoEmbedUrl } from '../../utils/weddings';
import { videoThumbSrc } from '../../utils/media';

/**
 * Links to uploaded videos are renewed while the page is open. Swapping the
 * source would restart a playing film, so the first link is kept until it
 * actually stops working, and playback then resumes where it was.
 */
function UploadedVideo({ url, title, onExpired }) {
  const [src, setSrc] = useState(url);
  const [failed, setFailed] = useState(false);
  const resumeAt = useRef(null);

  useEffect(() => {
    if (!failed || url === src) return;
    setFailed(false);
    setSrc(url);
  }, [failed, url, src]);

  return (
    <video
      src={videoThumbSrc(src)}
      controls
      controlsList="nodownload"
      playsInline
      preload="metadata"
      aria-label={title || 'Wedding video'}
      onError={(e) => {
        const { currentTime, paused } = e.currentTarget;
        if (currentTime > 1) resumeAt.current = { time: currentTime, play: !paused };
        setFailed(true);
        onExpired();
      }}
      onLoadedMetadata={(e) => {
        if (!resumeAt.current) return;
        e.currentTarget.currentTime = resumeAt.current.time;
        if (resumeAt.current.play) e.currentTarget.play().catch(() => {});
        resumeAt.current = null;
      }}
    />
  );
}

export default function WeddingVideos({ wedding, onDownload, onExpired }) {
  const { videos, unlocked } = wedding;
  if (!videos.length) return null;
  return (
    <section className="grad-section wed-videos" id="wedding-videos">
      <div className="grad-container">
        <GradSectionHeader label="Films" heading={sectionHeading(wedding, 'videos')} />
        <div className={`wed-videos__grid${videos.length === 1 ? ' wed-videos__grid--single' : ''}`}>
          {videos.map((v) => {
            const embed = !v.uploaded && videoEmbedUrl(v.url);
            return (
              <figure key={v.id} className="wed-video">
                <div className="wed-video__frame">
                  {v.uploaded && <UploadedVideo url={v.url} title={v.title} onExpired={onExpired} />}
                  {embed && (
                    <iframe
                      src={embed}
                      title={v.title || 'Wedding video'}
                      loading="lazy"
                      allow="accelerometer; encrypted-media; fullscreen; gyroscope; picture-in-picture"
                      allowFullScreen
                    />
                  )}
                  {!v.uploaded && !embed && (
                    <a href={v.url} className="wed-video__external" target="_blank" rel="noopener noreferrer">Watch the video ↗</a>
                  )}
                </div>
                {(v.title || (v.uploaded && unlocked)) && (
                  <figcaption className="wed-video__caption">
                    <span>{v.title}</span>
                    {v.uploaded && unlocked && (
                      <button type="button" onClick={() => onDownload({ videoId: v.id })} aria-label={`Download ${v.title || 'video'}`}>
                        <DownloadIcon width={16} height={16} /> Download
                      </button>
                    )}
                  </figcaption>
                )}
              </figure>
            );
          })}
        </div>
      </div>
    </section>
  );
}
