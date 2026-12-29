import { useRef, useState } from 'react';
import { Input } from './weddingFields';
import { newId, videoThumbSrc } from '../../utils/media';
import { formatBytes, uploadErrorMessage } from '../../utils/imageUpload';
import { MAX_VIDEO_BYTES, VIDEO_ACCEPT, validateVideoFile } from '../../utils/videoUpload';
import { uploadWeddingVideo } from '../../utils/weddingUpload';
import { videoEmbedUrl } from '../../utils/weddings';

/**
 * A wedding's films: uploads (stored privately) and YouTube/Vimeo links.
 * Uploading and deleting files happen straight away; titles, order and links
 * are saved with the wedding.
 */
export default function WeddingVideoManager({ galleryId, videos, onChange, onUploaded, onDelete, onUploadingChange, busy }) {
  const [percent, setPercent] = useState(null);
  const [link, setLink] = useState('');
  const [error, setError] = useState('');
  const input = useRef(null);

  const upload = async (file) => {
    const invalid = validateVideoFile(file);
    if (invalid) return setError(invalid);
    setError('');
    setPercent(0);
    onUploadingChange(true);
    try {
      onUploaded(await uploadWeddingVideo(galleryId, file, setPercent));
    } catch (err) {
      setError(uploadErrorMessage(err));
    } finally {
      setPercent(null);
      onUploadingChange(false);
    }
  };

  const addLink = () => {
    const url = link.trim();
    if (!videoEmbedUrl(url)) return setError('Paste a YouTube or Vimeo video link, e.g. https://youtu.be/…');
    setError('');
    setLink('');
    onChange((list) => [...list, { id: newId('video'), title: '', url, uploaded: false }]);
  };

  const move = (i, step) => onChange((list) => {
    const next = [...list];
    [next[i], next[i + step]] = [next[i + step], next[i]];
    return next;
  });

  const remove = (video) => {
    if (!video.uploaded) return onChange((list) => list.filter((v) => v.id !== video.id));
    if (window.confirm(`Permanently delete ${video.title || video.name}? This cannot be undone.`)) onDelete(video.id);
  };

  return (
    <>
      <div className="wed-admin-row">
        <Input
          value={link}
          onChange={setLink}
          placeholder="YouTube or Vimeo link"
          aria-label="YouTube or Vimeo link"
          onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); addLink(); } }}
        />
        <button type="button" className="admin-btn admin-btn--secondary" disabled={!link.trim()} onClick={addLink}>Add link</button>
        <button type="button" className="admin-btn admin-btn--primary" disabled={percent !== null} onClick={() => input.current?.click()}>
          {percent === null ? 'Upload video' : `Uploading ${percent}%`}
        </button>
      </div>
      <p className="grad-admin-note">
        Uploads can be up to {formatBytes(MAX_VIDEO_BYTES)} (MP4 works best). For longer films, use an unlisted YouTube or Vimeo link; anyone who has that link can watch it, so keep very private films as uploads.
      </p>
      {percent !== null && (
        <div className="admin-upload-progress" role="progressbar" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}>
          <div className="admin-upload-progress__bar" style={{ width: `${percent}%` }} />
        </div>
      )}
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <input ref={input} type="file" accept={VIDEO_ACCEPT} hidden onChange={(e) => {
        const [file] = e.target.files;
        e.target.value = '';
        if (file) upload(file);
      }} />

      <div className="team-admin-list">
        {videos.map((v, i) => {
          const name = v.title || v.name || `video ${i + 1}`;
          return (
            <div key={v.id} className="team-admin-row">
              {v.uploaded && <video className="wed-admin-video" src={videoThumbSrc(v.url)} muted playsInline preload="metadata" />}
              <div className="team-admin-row__body">
                <Input
                  value={v.title}
                  onChange={(title) => onChange((list) => list.map((x) => (x.id === v.id ? { ...x, title } : x)))}
                  placeholder="Title, e.g. Wedding Highlights"
                  aria-label={`Title for ${name}`}
                />
                <span className="team-admin-row__meta">{v.uploaded ? `${v.name} · ${formatBytes(v.size)}` : v.url}</span>
              </div>
              <div className="team-admin-row__actions">
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === 0} onClick={() => move(i, -1)} aria-label={`Move ${name} up`}>↑</button>
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === videos.length - 1} onClick={() => move(i, 1)} aria-label={`Move ${name} down`}>↓</button>
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" disabled={busy} onClick={() => remove(v)}>{v.uploaded ? 'Delete' : 'Remove'}</button>
              </div>
            </div>
          );
        })}
      </div>
    </>
  );
}
