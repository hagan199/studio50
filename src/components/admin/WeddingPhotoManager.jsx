import { useEffect, useRef, useState } from 'react';
import { formatBytes, uploadErrorMessage } from '../../utils/imageUpload';
import { WEDDING_ACCEPT, prepareWeddingPhoto, uploadWeddingPhoto } from '../../utils/weddingUpload';

const byName = (a, b) => a.name.localeCompare(b.name, undefined, { numeric: true });

/**
 * Upload and organise a wedding's photographs. Uploading and deleting happen
 * straight away; order, captions and albums are saved with the gallery.
 */
export default function WeddingPhotoManager({
  galleryId, photos, collections, savedCollections, onArrange, onUploaded, onDelete, onCover, onUploadingChange, busy,
}) {
  const [progress, setProgress] = useState(null); // { done, total, percent }
  const [failed, setFailed] = useState([]); // [{ file, reason }]
  const [uploadAlbum, setUploadAlbum] = useState('');
  const [selected, setSelected] = useState(() => new Set());
  const [dragOver, setDragOver] = useState(false);
  const input = useRef(null);
  const dragged = useRef(null);
  const stopped = useRef(false);

  // Leaving the editor stops the queue after the photo in progress.
  useEffect(() => {
    stopped.current = false;
    return () => { stopped.current = true; };
  }, []);

  const upload = async (files) => {
    if (!files.length || progress) return;
    const queue = [...files].sort(byName);
    const problems = [];
    setFailed([]);
    onUploadingChange(true);
    setProgress({ done: 0, total: queue.length, percent: 0 });

    // The next photo is resized while the current one uploads. They are sent
    // one at a time, so the gallery keeps the order of the file names.
    const prepare = (file) => file && prepareWeddingPhoto(file).then((ready) => ({ ready }), (err) => ({ err }));
    let upcoming = prepare(queue[0]);
    for (let i = 0; i < queue.length && !stopped.current; i += 1) {
      const { ready, err } = await upcoming;
      upcoming = prepare(queue[i + 1]);
      try {
        if (err) throw err;
        onUploaded(await uploadWeddingPhoto(galleryId, ready, uploadAlbum, (percent) => setProgress({ done: i, total: queue.length, percent })));
      } catch (reason) {
        problems.push({ file: queue[i], reason: uploadErrorMessage(reason) });
      }
      setProgress({ done: i + 1, total: queue.length, percent: 0 });
    }
    setFailed(problems);
    setProgress(null);
    onUploadingChange(false);
  };

  const patch = (id, changes) => onArrange((list) => list.map((p) => (p.id === id ? { ...p, ...changes } : p)));

  /** Move one photo to where another one is. */
  const moveTo = (id, targetId) => {
    if (!id || id === targetId) return;
    onArrange((list) => {
      const from = list.findIndex((p) => p.id === id);
      const to = list.findIndex((p) => p.id === targetId);
      if (from < 0 || to < 0) return list;
      const next = [...list];
      next.splice(to, 0, next.splice(from, 1)[0]);
      return next;
    });
  };

  const toggle = (id) => setSelected((prev) => {
    const next = new Set(prev);
    if (!next.delete(id)) next.add(id);
    return next;
  });

  const remove = async (ids) => {
    if (!window.confirm(`Permanently delete ${ids.length} photograph${ids.length === 1 ? '' : 's'}? This cannot be undone.`)) return;
    await onDelete(ids);
    setSelected(new Set());
  };

  const albumOptions = (list) => list.map((c) => <option key={c.id} value={c.id}>{c.name}</option>);
  const overall = progress ? Math.round(((progress.done + progress.percent / 100) / progress.total) * 100) : 0;

  return (
    <>
      <div
        className={`admin-image-field${dragOver ? ' admin-image-field--dragover' : ''}`}
        onDragOver={(e) => { if (dragged.current) return; e.preventDefault(); setDragOver(true); }}
        onDragLeave={() => setDragOver(false)}
        onDrop={(e) => { e.preventDefault(); setDragOver(false); upload(Array.from(e.dataTransfer.files)); }}
        onClick={() => !progress && input.current?.click()}
      >
        <div className="admin-image-field__empty">
          <span>{progress ? `Uploading photograph ${Math.min(progress.done + 1, progress.total)} of ${progress.total} — keep this page open` : 'Click or drag photographs here — select as many as you like'}</span>
          {!progress && <span className="admin-image-field__hint">JPG, PNG, WEBP or AVIF, up to 60MB each. Originals are kept in full resolution.</span>}
        </div>
      </div>
      {progress && (
        <div className="admin-upload-progress" role="progressbar" aria-valuenow={overall} aria-valuemin={0} aria-valuemax={100}>
          <div className="admin-upload-progress__bar" style={{ width: `${overall}%` }} />
        </div>
      )}
      <input ref={input} type="file" accept={WEDDING_ACCEPT} multiple hidden onChange={(e) => { upload(Array.from(e.target.files)); e.target.value = ''; }} />

      {failed.length > 0 && (
        <div className="admin-alert admin-alert--error" style={{ marginTop: 12 }}>
          {failed.length} photograph{failed.length === 1 ? '' : 's'} could not be uploaded:
          <ul className="wed-admin-failed">
            {failed.slice(0, 10).map((f) => <li key={f.file.name}>{f.file.name}: {f.reason}</li>)}
          </ul>
          <button type="button" className="admin-btn admin-btn--sm" onClick={() => upload(failed.map((f) => f.file))}>Try again</button>
        </div>
      )}

      {savedCollections.length > 0 && (
        <label className="wed-admin-inline">
          Add new uploads to
          <select className="admin-field__input" value={uploadAlbum} onChange={(e) => setUploadAlbum(e.target.value)}>
            <option value="">No album</option>
            {albumOptions(savedCollections)}
          </select>
        </label>
      )}

      {photos.length > 0 && (
        <div className="wed-admin-toolbar">
          <button type="button" className="admin-btn admin-btn--sm" onClick={() => setSelected(selected.size === photos.length ? new Set() : new Set(photos.map((p) => p.id)))}>
            {selected.size === photos.length ? 'Select none' : 'Select all'}
          </button>
          <button type="button" className="admin-btn admin-btn--sm" onClick={() => onArrange((list) => [...list].sort(byName))}>Sort by file name</button>
          {selected.size > 0 && (
            <>
              <span className="grad-admin-count">{selected.size} selected</span>
              {collections.length > 0 && (
                <select
                  className="admin-field__input"
                  value=""
                  aria-label="Move selected photographs to an album"
                  onChange={(e) => {
                    const collectionId = e.target.value === 'none' ? '' : e.target.value;
                    onArrange((list) => list.map((p) => (selected.has(p.id) ? { ...p, collectionId } : p)));
                    setSelected(new Set());
                  }}
                >
                  <option value="" disabled>Move to album…</option>
                  {albumOptions(collections)}
                  <option value="none">No album</option>
                </select>
              )}
              <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" disabled={busy} onClick={() => remove([...selected])}>Delete selected</button>
            </>
          )}
        </div>
      )}

      <div className="grad-admin-photos">
        {photos.map((p, i) => (
          <div
            key={p.id}
            className={`grad-admin-photo${selected.has(p.id) ? ' wed-admin-photo--selected' : ''}`}
            onDragOver={(e) => dragged.current && e.preventDefault()}
            onDrop={(e) => { e.preventDefault(); moveTo(dragged.current, p.id); }}
          >
            <div
              className="grad-admin-photo__thumb wed-admin-photo__thumb"
              draggable
              title="Drag to reorder"
              onDragStart={(e) => { dragged.current = p.id; e.dataTransfer.effectAllowed = 'move'; }}
              onDragEnd={() => { dragged.current = null; }}
            >
              <img src={p.thumbUrl} alt="" loading="lazy" draggable={false} />
              <span className="grad-admin-photo__index">{i + 1}</span>
              <label className="admin-checkbox wed-admin-photo__select">
                <input type="checkbox" checked={selected.has(p.id)} onChange={() => toggle(p.id)} aria-label={`Select ${p.name}`} />
              </label>
            </div>
            <div className="grad-admin-photo__body">
              <span className="wed-admin-photo__name" title={p.name}>{p.name} · {formatBytes(p.size)}</span>
              <input className="admin-field__input" placeholder="Caption (optional)" aria-label={`Caption for ${p.name}`} value={p.caption} onChange={(e) => patch(p.id, { caption: e.target.value })} />
              {collections.length > 0 && (
                <select className="admin-field__input" aria-label={`Album for ${p.name}`} value={p.collectionId} onChange={(e) => patch(p.id, { collectionId: e.target.value })}>
                  <option value="">No album</option>
                  {albumOptions(collections)}
                </select>
              )}
              <div className="grad-admin-photo__actions">
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === 0} onClick={() => moveTo(p.id, photos[i - 1].id)} aria-label={`Move ${p.name} earlier`}>←</button>
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === photos.length - 1} onClick={() => moveTo(p.id, photos[i + 1].id)} aria-label={`Move ${p.name} later`}>→</button>
                <button type="button" className="admin-btn admin-btn--sm" disabled={busy} onClick={() => onCover(p.id)}>Cover</button>
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" disabled={busy} onClick={() => remove([p.id])} aria-label={`Delete ${p.name}`}>✕</button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
