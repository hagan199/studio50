import { useEffect, useState } from 'react';
import api from '../../utils/api';
import useAdminSave from '../../hooks/useAdminSave';
import AdminToast from './AdminToast';
import AdminSaveBar from './AdminSaveBar';
import CoverEditor from './CoverEditor';
import GalleryField from './GalleryField';
import WeddingGalleryEditor from './WeddingGalleryEditor';
import { Area, Field, GalleryStatus, Input, VisibilityField, suggestPassword } from './weddingFields';
import { Section, LoadingSkeleton } from './AdminSection';
import { formatBytes, uploadErrorMessage, uploadImage, validateImageFile } from '../../utils/imageUpload';
import { uploadVideo } from '../../utils/videoUpload';
import { firstPicture, heroSlides } from '../../utils/coverSlides';
import { COVER_ACCEPT, uploadCoverFiles } from '../../utils/weddingUpload';
import { newId } from '../../utils/media';
import { coupleNames, formatWeddingDate, galleryPath } from '../../utils/weddings';

// Public page images only. Gallery photographs never go through the Media library.
const CATEGORY = 'weddings';
const PAGE_COVER_START = { x: 50, y: 50, zoom: 1 };

function NewGalleryForm({ onCreated }) {
  const [form, setForm] = useState({ partnerOne: '', partnerTwo: '', date: '', visibility: 'private', password: suggestPassword() });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const set = (patch) => setForm((prev) => ({ ...prev, ...patch }));

  const submit = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/api/weddings/admin/galleries', form);
      onCreated(res.data, form.password.trim());
    } catch (err) {
      setError(err.response?.data?.error || 'Could not create the wedding.');
      setBusy(false);
    }
  };

  return (
    <form className="admin-item-card" onSubmit={submit}>
      <div className="admin-item-card__header"><span className="admin-item-card__title">New wedding</span></div>
      <div className="admin-grid-2">
        <Field label="Partner one *"><Input value={form.partnerOne} onChange={(v) => set({ partnerOne: v })} placeholder="e.g. Abena" required /></Field>
        <Field label="Partner two *"><Input value={form.partnerTwo} onChange={(v) => set({ partnerTwo: v })} placeholder="e.g. Samuel" required /></Field>
        <Field label="Wedding date"><Input type="date" value={form.date} onChange={(v) => set({ date: v })} /></Field>
        <Field label="Gallery password *" hint="At least 8 characters. Stored encrypted, so note it down.">
          <Input value={form.password} onChange={(v) => set({ password: v })} minLength={8} required autoComplete="off" />
        </Field>
      </div>
      <VisibilityField value={form.visibility} onChange={(v) => set({ visibility: v })} />
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <button type="submit" className="admin-btn admin-btn--primary" disabled={busy}>{busy ? 'Creating…' : 'Create wedding'}</button>
    </form>
  );
}

function GalleryList({ galleries, onOpen, onCreated, onDeleted }) {
  const [adding, setAdding] = useState(false);
  const [error, setError] = useState('');

  const remove = async (g) => {
    const warning = `Delete the wedding of ${coupleNames(g)}?\n\nAll ${g.photoCount} photographs and ${g.videoCount} videos will be permanently deleted from the server. This cannot be undone.`;
    if (!window.confirm(warning)) return;
    setError('');
    try {
      await api.delete(`/api/weddings/admin/galleries/${g.id}`);
      onDeleted(g.id);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not delete the wedding.');
    }
  };

  return (
    <Section title="Couples" count={galleries.length} defaultOpen>
      <p className="grad-admin-note">
        One entry per couple. Published weddings marked “Show in the Weddings menu” appear in the menu dropdown and on the Weddings page, newest first.
      </p>
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      {galleries.length === 0 && !adding && (
        <div className="admin-empty-state"><div className="admin-empty-state__text">No weddings yet. Create the first one below.</div></div>
      )}
      <div className="team-admin-list">
        {galleries.map((g) => (
          <div key={g.id} className="team-admin-row">
            {g.coverUrl ? <img className="team-admin-row__photo" src={g.coverUrl} alt="" loading="lazy" /> : <span className="team-admin-row__photo" />}
            <div className="team-admin-row__body">
              <span className="team-admin-row__name">{coupleNames(g)}<GalleryStatus gallery={g} /></span>
              <span className="team-admin-row__meta">
                {[formatWeddingDate(g.date), `${g.photoCount} photo${g.photoCount === 1 ? '' : 's'}`, g.videoCount > 0 && `${g.videoCount} video${g.videoCount === 1 ? '' : 's'}`, g.bytes > 0 && formatBytes(g.bytes), { public: 'Public', details: 'Photos private', private: 'Private' }[g.visibility], g.listed && 'In the menu'].filter(Boolean).join(' · ')}
              </span>
            </div>
            <div className="team-admin-row__actions">
              <a className="admin-btn admin-btn--sm" href={`${galleryPath(g.slug)}?preview=1`} target="_blank" rel="noopener noreferrer">Preview ↗</a>
              <button type="button" className="admin-btn admin-btn--sm admin-btn--primary" onClick={() => onOpen(g.id)}>Manage</button>
              <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => remove(g)}>Delete</button>
            </div>
          </div>
        ))}
      </div>
      <div style={{ marginTop: 12 }}>
        {adding
          ? <NewGalleryForm onCreated={onCreated} />
          : <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setAdding(true)}>+ New wedding</button>}
      </div>
    </Section>
  );
}

/* ─────────────── Public Weddings page text ─────────────── */

function BlockText({ block, onChange, visibleLabel, story = false }) {
  return (
    <>
      <div className="admin-grid-2">
        <Field label="Eyebrow label"><Input value={block.label} onChange={(v) => onChange({ label: v })} /></Field>
        <Field label="Heading"><Input value={block.heading} onChange={(v) => onChange({ heading: v })} /></Field>
      </div>
      {story ? (
        <Field label="Description or story" hint="A sentence or two sits under the heading. A longer text, such as a couple’s story, gets its own section. Leave an empty line between paragraphs.">
          <Area rows={8} limit={8000} value={block.description} onChange={(v) => onChange({ description: v })} />
        </Field>
      ) : (
        <Field label="Description"><Area lists={false} limit={1000} value={block.description} onChange={(v) => onChange({ description: v })} /></Field>
      )}
      <label className="admin-checkbox">
        <input type="checkbox" checked={block.visible !== false} onChange={(e) => onChange({ visible: e.target.checked })} />
        {visibleLabel}
      </label>
    </>
  );
}

function PageCover({ hero, onChange }) {
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');

  const add = (url, video) => onChange((slides) => [...slides, { id: newId('slide'), url, video, ...PAGE_COVER_START, phone: null }]);
  const upload = async (files) => {
    setBusy('Uploading…');
    setError('');
    try {
      await uploadCoverFiles(files, {
        picture: async (file) => {
          const problem = validateImageFile(file);
          if (problem) throw new Error(`${file.name}: ${problem}`);
          add(await uploadImage(file, CATEGORY), false);
        },
        video: async (file, onProgress) => add(await uploadVideo(file, CATEGORY, onProgress), true),
        onStatus: setBusy,
      });
    } catch (err) {
      setError(uploadErrorMessage(err));
    } finally {
      setBusy('');
    }
  };

  return (
    <Field label="Cover pictures and videos" hint="With two or more, the cover becomes a slideshow. Remember to save.">
      <CoverEditor
        slides={heroSlides(hero)}
        title={hero.headline}
        start={PAGE_COVER_START}
        accept={COVER_ACCEPT}
        busy={busy}
        error={error}
        onChange={(slides) => onChange(() => slides)}
        onUpload={upload}
        onRemove={(slide) => onChange((slides) => slides.filter((s) => s.id !== slide.id))}
      />
    </Field>
  );
}

function PageEditor({ page, onChange }) {
  const { hero, experience, showcase, portfolio } = page;
  const patch = (key, changes) => onChange((prev) => ({ ...prev, [key]: { ...prev[key], ...changes } }));
  const setSteps = (items) => patch('experience', { items });

  return (
    <>
      <Section title="Weddings Page — Hero">
        <PageCover hero={hero} onChange={(change) => onChange((prev) => {
          const slides = change(heroSlides(prev.hero));
          return { ...prev, hero: { ...prev.hero, slides, imageUrl: firstPicture(slides) } };
        })} />
        <Field label="Label"><Input value={hero.label} onChange={(v) => patch('hero', { label: v })} /></Field>
        <Field label="Headline"><Input value={hero.headline} onChange={(v) => patch('hero', { headline: v })} /></Field>
        <Field label="Text"><Area rows={3} value={hero.subheadline} onChange={(v) => patch('hero', { subheadline: v })} /></Field>
        <div className="admin-grid-2">
          <Field label="Button text"><Input value={hero.ctaText} onChange={(v) => patch('hero', { ctaText: v })} /></Field>
          <Field label="Button link"><Input value={hero.ctaLink} onChange={(v) => patch('hero', { ctaLink: v })} placeholder="#contact" /></Field>
          <Field label="Second button text"><Input value={hero.secondaryCtaText} onChange={(v) => patch('hero', { secondaryCtaText: v })} /></Field>
          <Field label="Second button link"><Input value={hero.secondaryCtaLink} onChange={(v) => patch('hero', { secondaryCtaLink: v })} placeholder="#wedding-experience" /></Field>
        </div>
      </Section>

      <Section title="Weddings Page — How It Works" count={experience.items.length}>
        <BlockText block={experience} onChange={(c) => patch('experience', c)} visibleLabel="Show this section on the page" story />
        {experience.items.map((item, i) => {
          const set = (changes) => setSteps(experience.items.map((x, j) => (j === i ? { ...x, ...changes } : x)));
          return (
            <div key={item.id} className="admin-item-card">
              <div className="admin-item-card__header">
                <span className="admin-item-card__title">Step {i + 1}</span>
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => setSteps(experience.items.filter((_, j) => j !== i))}>Remove</button>
              </div>
              <Field label="Title"><Input value={item.title} onChange={(v) => set({ title: v })} /></Field>
              <Field label="Text"><Area lists={false} value={item.text} onChange={(v) => set({ text: v })} /></Field>
            </div>
          );
        })}
        <button type="button" className="admin-btn admin-btn--secondary" onClick={() => setSteps([...experience.items, { id: newId('exp'), title: '', text: '' }])}>+ Add step</button>
      </Section>

      <Section title="Weddings Page — Listed Weddings">
        <BlockText block={showcase} onChange={(c) => patch('showcase', c)} visibleLabel="Show listed weddings on the page" />
        <p className="grad-admin-note">Turn on “Show in the Weddings menu” inside a wedding to include it here.</p>
      </Section>

      <Section title="Weddings Page — Portfolio" count={portfolio.items.length}>
        <div className="admin-alert admin-alert--warning">These images are public. Only add photographs the couple has agreed to share.</div>
        <BlockText block={portfolio} onChange={(c) => patch('portfolio', c)} visibleLabel="Show this section on the page" />
        <GalleryField label="Portfolio images" value={portfolio.items} category={CATEGORY} onChange={(items) => patch('portfolio', { items })} />
      </Section>
    </>
  );
}

/* ─────────────── Overview ─────────────── */

function Overview({ onOpen }) {
  const [page, setPage] = useState(null);
  const [galleries, setGalleries] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/weddings/admin')
      .then((res) => { setGalleries(res.data.galleries); setPage(res.data.page); })
      .catch(() => setError('Could not load weddings. Is the server running?'));
  }, []);

  const { saving, toast, save } = useAdminSave(async () => {
    if (!page) return;
    setError('');
    try {
      const res = await api.put('/api/weddings/admin/page', page);
      setPage(res.data.page);
      setDirty(false);
    } catch (err) {
      setError(err.response?.data?.error || 'Save failed.');
      throw err;
    }
  });

  if (!page) return error ? <div className="admin-alert admin-alert--error">{error}</div> : <LoadingSkeleton />;

  const openGallery = (id, password) => {
    if (dirty && !window.confirm('The Weddings page text has unsaved changes. Leave without saving?')) return;
    onOpen({ id, password });
  };

  return (
    <div className="admin-editor">
      <AdminToast toast={toast} />
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <div className="admin-editor__header">
        <h2>Weddings</h2>
        <a href="/weddings" target="_blank" rel="noopener noreferrer" className="admin-btn admin-btn--secondary">View page ↗</a>
      </div>
      <GalleryList
        galleries={galleries}
        onOpen={openGallery}
        onCreated={(g, password) => {
          setGalleries((prev) => [g, ...prev]);
          openGallery(g.id, password);
        }}
        onDeleted={(id) => setGalleries((prev) => prev.filter((g) => g.id !== id))}
      />
      <PageEditor page={page} onChange={(next) => { setPage(next); setDirty(true); }} />
      <AdminSaveBar saving={saving} onSave={save} dirty={dirty} />
    </div>
  );
}

export default function WeddingsEditor() {
  // { id, password } — the password is only known right after it was set.
  const [open, setOpen] = useState(null);
  useEffect(() => { window.scrollTo({ top: 0 }); }, [open]);
  return open
    ? <WeddingGalleryEditor key={open.id} id={open.id} initialPassword={open.password} onBack={() => setOpen(null)} />
    : <Overview onOpen={setOpen} />;
}
