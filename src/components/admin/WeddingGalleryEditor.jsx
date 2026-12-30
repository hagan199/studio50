import { useEffect, useRef, useState } from 'react';
import api from '../../utils/api';
import useAdminSave from '../../hooks/useAdminSave';
import AdminToast from './AdminToast';
import AdminSaveBar from './AdminSaveBar';
import WeddingColorsEditor from './WeddingColorsEditor';
import WeddingContactsEditor from './WeddingContactsEditor';
import WeddingEventEditor from './WeddingEventEditor';
import WeddingPhotoManager from './WeddingPhotoManager';
import WeddingVideoManager from './WeddingVideoManager';
import { Section, LoadingSkeleton } from './AdminSection';
import { Area, Field, GalleryStatus, Input, VisibilityField, suggestPassword } from './weddingFields';
import { newId } from '../../utils/media';
import { uploadErrorMessage } from '../../utils/imageUpload';
import { WEDDING_ACCEPT, uploadWeddingCover } from '../../utils/weddingUpload';
import { coupleNames, galleryPath } from '../../utils/weddings';

/** The part of a gallery that is edited here and stored with "Save Changes". */
const toDraft = (g) => ({
  partnerOne: g.partnerOne,
  partnerTwo: g.partnerTwo,
  date: g.date,
  location: g.location,
  hashtag: g.hashtag,
  intro: g.intro,
  story: g.story,
  listed: g.listed,
  visibility: g.visibility,
  venue: g.venue,
  address: g.address,
  mapUrl: g.mapUrl,
  dressCode: g.dressCode,
  directions: g.directions,
  headings: g.headings,
  events: g.events,
  videos: g.videos,
  details: g.details,
  rsvpNote: g.rsvpNote,
  contacts: g.contacts,
  colors: g.colors,
  showCountdown: g.showCountdown,
  collections: g.collections,
  photos: g.photos,
});

/* ─────────────── Link, password and access ─────────────── */

function CopyButton({ text, children }) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      window.prompt('Copy this:', text);
    }
  };
  return <button type="button" className="admin-btn admin-btn--secondary" onClick={copy}>{copied ? 'Copied ✓' : children}</button>;
}

function AccessPanel({ gallery, password, busy, onAccess, onPassword }) {
  const [draft, setDraft] = useState('');
  const link = `${window.location.origin}${galleryPath(gallery.slug)}`;
  const invite = `${coupleNames(gallery)} — wedding photographs\n${link}\nPassword: ${password}`;

  const confirmAccess = (action, message) => window.confirm(message) && onAccess(action);

  return (
    <Section title="Sharing & Access" defaultOpen>
      <Field label="Page link">
        <div className="wed-admin-row">
          <input className="admin-field__input" value={link} readOnly onFocus={(e) => e.target.select()} />
          <CopyButton text={link}>Copy link</CopyButton>
        </div>
      </Field>

      {password && (
        <div className="admin-alert admin-alert--success wed-admin-password">
          <span>Password: <strong>{password}</strong><br />Share it now or write it down — it is stored encrypted and cannot be shown again.</span>
          <CopyButton text={invite}>Copy link + password</CopyButton>
        </div>
      )}

      <Field label="Change password" hint="At least 8 characters. Everyone who opened the gallery with the old password has to enter the new one.">
        <div className="wed-admin-row">
          <Input value={draft} onChange={setDraft} placeholder="New password" autoComplete="off" />
          <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setDraft(suggestPassword())}>Suggest</button>
          <button
            type="button"
            className="admin-btn admin-btn--primary"
            disabled={busy || draft.trim().length < 8}
            onClick={async () => { if (await onPassword(draft.trim())) setDraft(''); }}
          >
            Change
          </button>
        </div>
      </Field>

      <div className="wed-admin-actions">
        {gallery.published ? (
          <button type="button" className="admin-btn admin-btn--secondary" disabled={busy} onClick={() => onAccess('unpublish')}>Unpublish</button>
        ) : (
          <button type="button" className="admin-btn admin-btn--primary" disabled={busy} onClick={() => onAccess('publish')}>Publish wedding</button>
        )}
        {gallery.accessEnabled ? (
          <button type="button" className="admin-btn admin-btn--danger" disabled={busy}
            onClick={() => confirmAccess('revoke', 'Revoke access? Nobody will be able to open this gallery, including guests viewing it right now.')}>
            Revoke all access
          </button>
        ) : (
          <button type="button" className="admin-btn admin-btn--primary" disabled={busy} onClick={() => onAccess('restore')}>Restore access</button>
        )}
        <button type="button" className="admin-btn admin-btn--secondary" disabled={busy}
          onClick={() => confirmAccess('sign-out-guests', 'Sign out all guests? They can come back in with the current password.')}>
          Sign out all guests
        </button>
        <button type="button" className="admin-btn admin-btn--secondary" disabled={busy}
          onClick={() => confirmAccess('new-link', 'Create a new link? The current link will stop working for everyone who has it.')}>
          Create new link
        </button>
      </div>
      <p className="grad-admin-note">
        {!gallery.published && 'Draft: only you can see this wedding. '}
        {!gallery.accessEnabled && 'Access is revoked: guests see a “gallery is closed” message. '}
        These buttons take effect immediately.
      </p>
    </Section>
  );
}

/* ─────────────── Cover ─────────────── */

function CoverField({ gallery, onChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  const run = async (job) => {
    setBusy(true);
    setError('');
    try {
      onChange(await job());
    } catch (err) {
      setError(uploadErrorMessage(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <Field label="Cover image" hint="Shown behind the couple’s names before the password is entered. You can also pick one from the photographs below.">
      {gallery.coverUrl && <img className="wed-admin-cover" src={gallery.coverUrl} alt="Current cover" />}
      <div className="wed-admin-actions">
        <button type="button" className="admin-btn admin-btn--secondary" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Working…' : gallery.coverUrl ? 'Replace cover' : 'Upload cover'}
        </button>
        {gallery.coverUrl && (
          <button type="button" className="admin-btn admin-btn--danger" disabled={busy}
            onClick={() => run(async () => (await api.delete(`/api/weddings/admin/galleries/${gallery.id}/cover`)).data)}>
            Remove
          </button>
        )}
      </div>
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <input ref={input} type="file" accept={WEDDING_ACCEPT} hidden onChange={(e) => {
        const [file] = e.target.files;
        e.target.value = '';
        if (file) run(() => uploadWeddingCover(gallery.id, file));
      }} />
    </Field>
  );
}

/* ─────────────── Gallery editor ─────────────── */

export default function WeddingGalleryEditor({ id, initialPassword = '', onBack }) {
  const base = `/api/weddings/admin/galleries/${id}`;
  // `gallery` is what the server has; `draft` holds the edits not saved yet.
  const [gallery, setGallery] = useState(null);
  const [draft, setDraft] = useState(null);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [password, setPassword] = useState(initialPassword);
  const draftRef = useRef(draft);
  draftRef.current = draft;

  useEffect(() => {
    api.get(base)
      .then((res) => { setGallery(res.data); setDraft(toDraft(res.data)); })
      .catch((err) => setError(err.response?.data?.error || 'Could not load this gallery.'));
  }, [base]);

  useEffect(() => {
    if (!dirty && !uploading) return undefined;
    const warn = (e) => e.preventDefault();
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty, uploading]);

  const { saving, toast, save } = useAdminSave(async () => {
    if (!draft) return;
    setError('');
    try {
      const sent = draft;
      const res = await api.patch(base, {
        ...sent,
        videos: sent.videos.map(({ id: videoId, title, url, uploaded }) => ({ id: videoId, title, uploaded, url: uploaded ? '' : url })),
        photos: sent.photos.map(({ id: photoId, caption, collectionId }) => ({ id: photoId, caption, collectionId })),
      });
      setGallery(res.data);
      // Keep anything typed or uploaded while the save was on its way.
      if (draftRef.current === sent) {
        setDraft(toDraft(res.data));
        setDirty(false);
      }
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed.');
      throw err;
    }
  });

  if (!gallery || !draft) {
    return (
      <div className="admin-editor">
        {error ? <div className="admin-alert admin-alert--error">{error}</div> : <LoadingSkeleton />}
        {error && <button type="button" className="admin-btn admin-btn--secondary" onClick={onBack}>← All weddings</button>}
      </div>
    );
  }

  const set = (patch) => { setDraft((prev) => ({ ...prev, ...patch })); setDirty(true); };
  const setPhotos = (update) => { setDraft((prev) => ({ ...prev, photos: update(prev.photos) })); setDirty(true); };

  /** Actions that apply straight away; unsaved edits in the form are kept. */
  const act = async (path, body) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`${base}/${path}`, body);
      setGallery(res.data);
      return true;
    } catch (err) {
      setError(err.response?.data?.error || 'That did not work. Please try again.');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return false;
    } finally {
      setBusy(false);
    }
  };

  const changePassword = async (next) => {
    const ok = await act('password', { password: next });
    if (ok) setPassword(next);
    return ok;
  };

  const deletePhotos = async (ids) => {
    if (await act('photos/delete', { ids })) {
      const gone = new Set(ids);
      setDraft((prev) => ({ ...prev, photos: prev.photos.filter((p) => !gone.has(p.id)) }));
    }
  };

  const deleteVideo = async (videoId) => {
    if (await act('videos/delete', { id: videoId })) {
      setDraft((prev) => ({ ...prev, videos: prev.videos.filter((v) => v.id !== videoId) }));
    }
  };

  const leave = () => {
    if (uploading && !window.confirm('Files are still uploading. Leave and stop the upload?')) return;
    if (!uploading && dirty && !window.confirm('Leave without saving your changes?')) return;
    onBack();
  };

  const patchItem = (key, i, changes) => set({ [key]: draft[key].map((x, j) => (j === i ? { ...x, ...changes } : x)) });
  const removeItem = (key, i) => set({ [key]: draft[key].filter((_, j) => j !== i) });

  return (
    <div className="admin-editor">
      <AdminToast toast={toast} />
      <div className="team-admin-back">
        <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={leave}>← All weddings</button>
      </div>
      <div className="admin-editor__header">
        <h2>{coupleNames(draft)}<GalleryStatus gallery={gallery} /></h2>
        <a href={`${galleryPath(gallery.slug)}?preview=1`} target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn--secondary">Preview page ↗</a>
      </div>
      {dirty && <p className="grad-admin-note">The preview shows saved content — save first to see your latest changes.</p>}
      {error && <div className="admin-alert admin-alert--error">{error}</div>}

      <AccessPanel gallery={gallery} password={password} busy={busy} onAccess={(action) => act('access', { action })} onPassword={changePassword} />

      <Section title="Visibility" defaultOpen>
        <VisibilityField value={draft.visibility} onChange={(v) => set({ visibility: v })} />
        <label className="admin-checkbox">
          <input type="checkbox" checked={draft.listed} onChange={(e) => set({ listed: e.target.checked })} />
          Show in the Weddings menu and on the Weddings page
        </label>
        <p className="grad-admin-note">Ask the couple first: this shows their names, date, cover and welcome message to everyone. The wedding must also be published.</p>
      </Section>

      <Section title="Wedding Details" defaultOpen>
        <div className="admin-grid-2">
          <Field label="Partner one *"><Input value={draft.partnerOne} onChange={(v) => set({ partnerOne: v })} /></Field>
          <Field label="Partner two *"><Input value={draft.partnerTwo} onChange={(v) => set({ partnerTwo: v })} /></Field>
          <Field label="Wedding date"><Input type="date" value={draft.date} onChange={(v) => set({ date: v })} /></Field>
          <Field label="Location"><Input value={draft.location} onChange={(v) => set({ location: v })} placeholder="e.g. Kumasi, Ghana" /></Field>
        </div>
        <label className="admin-checkbox">
          <input type="checkbox" checked={draft.showCountdown} onChange={(e) => set({ showCountdown: e.target.checked })} />
          Show the countdown under the cover image
        </label>
        <p className="grad-admin-note">It counts to the first event on the wedding date, or to the start of that day if no time is set. After the wedding it says “Happily married since”.</p>
        <CoverField gallery={gallery} onChange={setGallery} />
        <Field label="Welcome message" hint="One or two sentences. Visible before the password is entered.">
          <Area limit={600} value={draft.intro} onChange={(v) => set({ intro: v })} placeholder="Thank you for celebrating with us." />
        </Field>
        <Field label="Hashtag (optional)"><Input value={draft.hashtag} onChange={(v) => set({ hashtag: v })} placeholder="#AbenaAndSamuel2026" /></Field>
        <Field label="Their story / description" hint="Leave a blank line between paragraphs. Start lines with “- ” for a bullet list.">
          <Area rows={8} limit={8000} value={draft.story} onChange={(v) => set({ story: v })} />
        </Field>
      </Section>

      <WeddingColorsEditor colors={draft.colors} names={coupleNames(draft)} onChange={(colors) => set({ colors })} />

      <WeddingEventEditor draft={draft} onChange={set} />

      <WeddingContactsEditor
        galleryId={id}
        draft={draft}
        onChange={set}
        onPatchContact={(contactId, changes) => {
          setDraft((prev) => ({ ...prev, contacts: prev.contacts.map((c) => (c.id === contactId ? { ...c, ...changes } : c)) }));
          setDirty(true);
        }}
        onUploadingChange={setUploading}
      />

      <Section title="More Details" count={draft.details.length}>
        <p className="grad-admin-note">Optional cards for anything else, e.g. accommodation, gifts, contacts or livestream.</p>
        {draft.details.map((d, i) => (
          <div key={d.id} className="admin-item-card">
            <div className="admin-item-card__header">
              <span className="admin-item-card__title">{d.title || `Card ${i + 1}`}</span>
              <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => removeItem('details', i)}>Remove</button>
            </div>
            <Field label="Title"><Input value={d.title} onChange={(v) => patchItem('details', i, { title: v })} placeholder="e.g. Where to Stay" /></Field>
            <Field label="Text"><Area value={d.text} onChange={(v) => patchItem('details', i, { text: v })} /></Field>
            <div className="admin-grid-2">
              <Field label="Link text"><Input value={d.linkLabel} onChange={(v) => patchItem('details', i, { linkLabel: v })} placeholder="e.g. Directions" /></Field>
              <Field label="Link"><Input value={d.linkUrl} onChange={(v) => patchItem('details', i, { linkUrl: v })} placeholder="https://maps.app.goo.gl/…" /></Field>
            </div>
          </div>
        ))}
        <button type="button" className="admin-btn admin-btn--secondary" onClick={() => set({ details: [...draft.details, { id: newId('detail'), title: '', text: '', linkLabel: '', linkUrl: '' }] })}>+ Add card</button>
      </Section>

      <Section title="Albums" count={draft.collections.length}>
        <p className="grad-admin-note">Optional groups guests can filter by, e.g. Ceremony, Reception, Family. Assign photographs to them below.</p>
        {draft.collections.map((c, i) => (
          <div key={c.id} className="admin-list-row">
            <input className="admin-field__input" value={c.name} onChange={(e) => patchItem('collections', i, { name: e.target.value })} placeholder="Album name" />
            <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => removeItem('collections', i)} aria-label={`Remove album ${c.name}`}>✕</button>
          </div>
        ))}
        <button type="button" className="admin-btn admin-btn--secondary admin-btn--sm" onClick={() => set({ collections: [...draft.collections, { id: newId('album'), name: '' }] })}>+ Add album</button>
      </Section>

      <Section title="Videos" count={draft.videos.length} defaultOpen>
        <WeddingVideoManager
          galleryId={id}
          videos={draft.videos}
          onChange={(update) => { setDraft((prev) => ({ ...prev, videos: update(prev.videos) })); setDirty(true); }}
          onUploaded={(video) => setDraft((prev) => ({ ...prev, videos: [...prev.videos, video] }))}
          onDelete={deleteVideo}
          onUploadingChange={setUploading}
          busy={busy}
        />
      </Section>

      <Section title="Photographs" count={draft.photos.length} defaultOpen>
        <WeddingPhotoManager
          galleryId={id}
          photos={draft.photos}
          collections={draft.collections.filter((c) => c.name.trim())}
          savedCollections={gallery.collections}
          onArrange={setPhotos}
          onUploaded={(photo) => setDraft((prev) => ({ ...prev, photos: [...prev.photos, photo] }))}
          onDelete={deletePhotos}
          onCover={(photoId) => act('cover/from-photo', { photoId })}
          onUploadingChange={setUploading}
          busy={busy}
        />
      </Section>

      <AdminSaveBar saving={saving} onSave={save} dirty={dirty} />
    </div>
  );
}
