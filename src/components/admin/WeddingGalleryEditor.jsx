import { useEffect, useRef, useState } from 'react';
import api from '../../utils/api';
import useAdminSave from '../../hooks/useAdminSave';
import useUploadJob from '../../hooks/useUploadJob';
import AdminToast from './AdminToast';
import AdminSaveBar from './AdminSaveBar';
import CoverEditor from './CoverEditor';
import WeddingColorsEditor from './WeddingColorsEditor';
import WeddingContactsEditor from './WeddingContactsEditor';
import { SchedulePicturesEditor, WeatherEditor } from './WeddingDayExtras';
import WeddingEventEditor from './WeddingEventEditor';
import WeddingPhotoManager from './WeddingPhotoManager';
import WeddingVideoManager from './WeddingVideoManager';
import WeddingShareEditor from './WeddingShareEditor';
import WeddingTabs, { TabLink, TabPanel } from './WeddingTabs';
import { Section, LoadingSkeleton } from './AdminSection';
import { Area, BoldToggle, Field, GalleryStatus, HeadingField, Input, VisibilityField, suggestPassword } from './weddingFields';
import { newId } from '../../utils/media';
import { COVER_ACCEPT, uploadCoverFiles, uploadSharePicture, uploadWeddingCover, uploadWeddingCoverVideo } from '../../utils/weddingUpload';
import { coupleNames, galleryPath } from '../../utils/weddings';

/** The part of a gallery that is edited here and stored with "Save Changes". */
const toDraft = (g) => ({
  partnerOne: g.partnerOne,
  partnerTwo: g.partnerTwo,
  date: g.date,
  startTime: g.startTime,
  endTime: g.endTime,
  bold: g.bold,
  covers: g.covers,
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
  scheduleImages: g.scheduleImages,
  showWeather: g.showWeather,
  weatherPlace: g.weatherPlace,
  details: g.details,
  sharePicture: g.sharePicture,
  shareTitle: g.shareTitle,
  shareText: g.shareText,
  rsvpNote: g.rsvpNote,
  contacts: g.contacts,
  colors: g.colors,
  showCountdown: g.showCountdown,
  showDetails: g.showDetails,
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

/** Shown above the tabs, because the password can only be read once. */
function PasswordNotice({ gallery, password }) {
  const link = `${window.location.origin}${galleryPath(gallery.slug)}`;
  return (
    <div className="admin-alert admin-alert--success wed-admin-password">
      <span>Password: <strong>{password}</strong><br />Share it now or write it down — it is stored encrypted and cannot be shown again.</span>
      <CopyButton text={`${coupleNames(gallery)} — wedding photographs\n${link}\nPassword: ${password}`}>Copy link + password</CopyButton>
    </div>
  );
}

function AccessPanel({ gallery, busy, onAccess, onPassword }) {
  const [draft, setDraft] = useState('');
  const link = `${window.location.origin}${galleryPath(gallery.slug)}`;

  const confirmAccess = (action, message) => window.confirm(message) && onAccess(action);

  return (
    <Section title="Sharing & Access" defaultOpen>
      <Field label="Page link" hint="Made from the couple’s names. If you change the names, the link changes too, and the earlier one still works.">
        <div className="wed-admin-row">
          <input className="admin-field__input" value={link} readOnly onFocus={(e) => e.target.select()} />
          <CopyButton text={link}>Copy link</CopyButton>
        </div>
      </Field>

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

/** Pictures are stored as soon as they are added; order and position with Save. */
function CoverField({ gallery, slides, title, onChange, onStored, onUploadingChange }) {
  const { busy, error, run, setBusy } = useUploadJob(onUploadingChange);

  return (
    <Field label="Cover pictures and videos" hint="Shown behind the couple’s names, also before the password is entered. With two or more, the cover becomes a slideshow.">
      <CoverEditor
        slides={slides}
        title={title}
        start={{ x: 50, y: 28, zoom: 1 }}
        accept={COVER_ACCEPT}
        busy={busy}
        error={error}
        onChange={onChange}
        onUpload={(files) => run(() => uploadCoverFiles(files, {
          picture: async (file) => onStored(await uploadWeddingCover(gallery.id, file)),
          video: async (file, onProgress) => onStored(await uploadWeddingCoverVideo(gallery.id, file, onProgress)),
          onStatus: setBusy,
        }))}
        onRemove={(slide) => run(async () => onStored((await api.delete(`/api/weddings/admin/galleries/${gallery.id}/cover/${slide.id}`)).data))}
      />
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
  const [tab, setTab] = useState('');
  const tabsTop = useRef(null);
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

  // Keep the picture for link previews in step with the saved cover. If it
  // fails, the preview simply uses the whole cover picture.
  const cutTried = useRef('');
  useEffect(() => {
    if (!gallery?.shareCut || gallery.shareReady || cutTried.current === gallery.shareCut) return;
    cutTried.current = gallery.shareCut;
    uploadSharePicture(gallery)
      .then(({ shareCut, shareReady }) => setGallery((prev) => (prev.shareCut === shareCut ? { ...prev, shareReady } : prev)))
      .catch((err) => console.warn('Link preview picture:', err.message));
  }, [gallery]);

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

  /** Pictures were added to or removed from `key`: keep order and positions not saved yet. */
  const takePictures = (key) => (saved) => {
    setGallery(saved);
    setDraft((prev) => {
      const known = new Set(prev[key].map((c) => c.id));
      const stored = new Map(saved[key].map((c) => [c.id, c]));
      const kept = prev[key].filter((c) => stored.has(c.id));
      const added = saved[key].filter((c) => !known.has(c.id));
      return { ...prev, [key]: added[0] && added[0] === saved[key][0] ? [...added, ...kept] : [...kept, ...added] };
    });
  };
  const takeCovers = takePictures('covers');
  const takeSharePicture = (saved) => {
    setGallery(saved);
    setDraft((prev) => ({ ...prev, sharePicture: saved.sharePicture }));
  };
  /** One of the cover pictures for the link, or null to follow the cover again. */
  const pickSharePicture = async (coverId) => {
    const path = `${base}/share-source`;
    takeSharePicture((await (coverId ? api.post(`${path}/from-cover`, { coverId }) : api.delete(path))).data);
  };

  /** Actions that apply straight away; unsaved edits in the form are kept. */
  const act = async (path, body) => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post(`${base}/${path}`, body);
      if (path.startsWith('cover')) takeCovers(res.data);
      else setGallery(res.data);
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
    if (ok) {
      setPassword(next);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    }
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

  /** Every tab starts at its top, however far down the last one was. */
  const openTab = (key) => {
    setTab(key);
    if (tabsTop.current.getBoundingClientRect().top < 0) tabsTop.current.scrollIntoView({ block: 'start', behavior: 'instant' });
  };
  // Marked in the menu, so it is clear what guests would find missing.
  const empty = {
    '': !draft.covers.length && !draft.intro.trim(),
    story: !draft.story.trim(),
    schedule: !draft.events.length,
    rsvp: !draft.contacts.length,
    photos: !draft.photos.length && !draft.videos.length,
  };

  const boldButton = (key, name) => <BoldToggle name={name} on={Boolean(draft.bold[key])} onChange={(on) => set({ bold: { ...draft.bold, [key]: on } })} />;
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

      {password && <PasswordNotice gallery={gallery} password={password} />}
      {!gallery.published && <p className="grad-admin-note">This wedding is a draft, so only you can see it. Publish it in <TabLink to="settings" onOpen={openTab} /> when it is ready.</p>}

      <div ref={tabsTop} className="wed-tabs__top" />
      <WeddingTabs active={tab} onOpen={openTab} empty={empty} />

      <TabPanel tab="" active={tab} slug={gallery.slug} onOpen={openTab}>
        <Section title="Names & Cover" defaultOpen>
          <div className="admin-grid-2">
            <Field label="Partner one *"><Input value={draft.partnerOne} onChange={(v) => set({ partnerOne: v })} /></Field>
            <Field label="Partner two *"><Input value={draft.partnerTwo} onChange={(v) => set({ partnerTwo: v })} /></Field>
          </div>
          <CoverField gallery={gallery} slides={draft.covers} title={coupleNames(draft)} onChange={(covers) => set({ covers })} onStored={takeCovers} onUploadingChange={setUploading} />
        </Section>

        <Section title="Welcome Message, Date & Venue" defaultOpen>
          <Field label="Welcome message" hint="One or two sentences. Visible before the password is entered.">
            <Area limit={600} value={draft.intro} onChange={(v) => set({ intro: v })} placeholder="Thank you for celebrating with us." />
          </Field>
          <div className="wed-admin-when">
            <Field label="Wedding date"><div className="wed-admin-when__row"><Input type="date" value={draft.date} onChange={(v) => set({ date: v })} />{boldButton('date', 'date')}</div></Field>
            <Field label="Time" hint="Start and end. The end is optional.">
              <div className="wed-admin-when__row">
                <Input type="time" aria-label="Start time" value={draft.startTime} onChange={(v) => set({ startTime: v })} />
                <span aria-hidden="true">–</span>
                <Input type="time" aria-label="End time" value={draft.endTime} onChange={(v) => set({ endTime: v })} />
                {boldButton('time', 'time')}
              </div>
            </Field>
            <Field label="Venue"><div className="wed-admin-when__row"><Input value={draft.venue} onChange={(v) => set({ venue: v })} placeholder="e.g. St. Peter’s Cathedral Basilica" />{boldButton('venue', 'venue')}</div></Field>
            <Field label="Town or area" hint="Shown after the venue on the cover."><Input value={draft.location} onChange={(v) => set({ location: v })} placeholder="e.g. Kumasi, Ghana" /></Field>
          </div>
          <p className="grad-admin-note">Press <b>B</b> to show the date, time or venue in bold on the page.</p>
          <Field label="Dress code (optional)" hint="Shown on the cover, below the venue."><Area value={draft.dressCode} onChange={(v) => set({ dressCode: v })} placeholder="e.g. Strictly formal. Colours: emerald and gold." /></Field>
          <Field label="Hashtag (optional)"><Input value={draft.hashtag} onChange={(v) => set({ hashtag: v })} placeholder="#AbenaAndSamuel2026" /></Field>
          <label className="admin-checkbox">
            <input type="checkbox" checked={draft.showCountdown} onChange={(e) => set({ showCountdown: e.target.checked })} />
            Show the countdown under the cover image
          </label>
          <p className="grad-admin-note">It counts to the start time above. Without one, it uses the first event on the wedding date, or the start of that day. After the wedding it says “Happily married since”.</p>
        </Section>

      </TabPanel>

      <TabPanel tab="story" active={tab} slug={gallery.slug} onOpen={openTab}>
        <Section title="Their Story" defaultOpen>
          <HeadingField name="story" draft={draft} onChange={set} />
          <Field label="Their story / description" hint="Leave an empty line between paragraphs. Select words, then press B to make them bold.">
            <Area rows={8} limit={8000} value={draft.story} onChange={(v) => set({ story: v })} />
          </Field>
        </Section>
      </TabPanel>

      <TabPanel tab="schedule" active={tab} slug={gallery.slug} onOpen={openTab}>
        <WeddingEventEditor draft={draft} onChange={set} onOpenTab={openTab} />

        <Section title="Good to Know — Extra Cards" count={draft.details.length}>
          <p className="grad-admin-note">Optional cards for anything else, e.g. accommodation, gifts or livestream. They show in “Good to Know”, when it is ticked above.</p>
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

        <SchedulePicturesEditor galleryId={id} pictures={draft.scheduleImages} onChange={(scheduleImages) => set({ scheduleImages })} onStored={takePictures('scheduleImages')} onUploadingChange={setUploading} />
        <WeatherEditor draft={draft} found={gallery.weatherFound} places={gallery.weatherPlaces} onChange={set} />
      </TabPanel>

      <TabPanel tab="rsvp" active={tab} slug={gallery.slug} onOpen={openTab}>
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
      </TabPanel>

      <TabPanel tab="photos" active={tab} slug={gallery.slug} onOpen={openTab}>
        <Section title="Videos" count={draft.videos.length} defaultOpen>
          <HeadingField name="videos" draft={draft} onChange={set} />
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

        <Section title="Photographs" count={draft.photos.length} defaultOpen>
          <HeadingField name="photos" draft={draft} onChange={set} />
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
      </TabPanel>

      <TabPanel tab="settings" active={tab} slug={gallery.slug} onOpen={openTab}>
        <AccessPanel gallery={gallery} busy={busy} onAccess={(action) => act('access', { action })} onPassword={changePassword} />

        <Section title="Visibility" defaultOpen>
          <VisibilityField value={draft.visibility} onChange={(v) => set({ visibility: v })} />
          <label className="admin-checkbox">
            <input type="checkbox" checked={draft.listed} onChange={(e) => set({ listed: e.target.checked })} />
            Show in the Weddings menu and on the Weddings page
          </label>
          <p className="grad-admin-note">Ask the couple first: this shows their names, date, cover and welcome message to everyone. The wedding must also be published.</p>
        </Section>

        <WeddingShareEditor galleryId={id} draft={draft} defaults={gallery.shareDefaults} link={`${window.location.host}${galleryPath(gallery.slug)}`} onChange={set} onPick={pickSharePicture} onStored={takeSharePicture} onUploadingChange={setUploading} />

        <WeddingColorsEditor colors={draft.colors} names={coupleNames(draft)} onChange={(colors) => set({ colors })} />
      </TabPanel>

      <AdminSaveBar saving={saving} onSave={save} dirty={dirty} />
    </div>
  );
}
