import { useRef } from 'react';
import { Section } from './AdminSection';
import { Positioner } from './CoverEditor';
import { Field, Input } from './weddingFields';
import useUploadJob from '../../hooks/useUploadJob';
import { slideStyle } from '../../utils/coverSlides';
import { WEDDING_ACCEPT, uploadShareSource } from '../../utils/weddingUpload';

const START = { x: 50, y: 28, zoom: 1 };

/** Which picture the link shows: the cover by itself, one of its pictures, or another. */
function SharePicture({ galleryId, chosen, covers, onChange, onPick, onStored, onUploadingChange }) {
  const { busy, error, run } = useUploadJob(onUploadingChange);
  const input = useRef(null);
  const own = chosen && !covers.some((c) => c.id === chosen.from) ? chosen : null;
  const option = (key, on, name, picture, onClick) => (
    <button key={key} type="button" className={`wed-admin-pick${on ? ' is-selected' : ''}`} aria-pressed={on} disabled={Boolean(busy)} onClick={on ? undefined : onClick}>
      {picture ? <img src={picture.url} alt="" style={slideStyle(picture)} /> : <span className="wed-admin-pick__none" />}
      <span>{name}</span>
    </button>
  );

  return (
    <Field label="Picture" hint="Everyone who gets the link sees this picture, even when the page needs a password.">
      <div className="wed-admin-picks" role="group" aria-label="Picture for the link">
        {option('auto', !chosen, 'Same as cover', covers[0], () => run(() => onPick(null)))}
        {covers.map((c, i) => option(c.id, chosen?.from === c.id, `Cover picture ${i + 1}`, c, () => run(() => onPick(c.id))))}
        {own && option('own', true, 'Your picture', own)}
      </div>
      <button type="button" className="admin-btn admin-btn--secondary" disabled={Boolean(busy)} onClick={() => input.current?.click()}>{busy || 'Upload another picture'}</button>
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <input ref={input} type="file" accept={WEDDING_ACCEPT} hidden onChange={(e) => {
        const [file] = e.target.files;
        e.target.value = '';
        if (file) run(async () => onStored(await uploadShareSource(galleryId, file)));
      }} />
      {chosen ? (
        <div className="cover-editor__position">
          <div className="cover-editor__head"><strong>Position the picture</strong></div>
          <p className="grad-admin-note">Drag the picture to choose what shows, and zoom in to move it further. Then save.</p>
          <Positioner key={chosen.id} slide={chosen} ratio="1200 / 630" start={START} onChange={(place) => onChange({ ...chosen, ...place })} />
        </div>
      ) : covers.length > 0 && <p className="grad-admin-note">It follows your first cover picture and its position. To position it just for the link, press one of the cover pictures.</p>}
    </Field>
  );
}

/** How the couple's link looks in a WhatsApp chat, and the picture and words in it. */
export default function WeddingShareEditor({ galleryId, draft, defaults, link, onChange, onPick, onStored, onUploadingChange }) {
  const covers = draft.covers.filter((c) => !c.video);
  const picture = draft.sharePicture || covers[0];
  return (
    <Section title="Link Preview" defaultOpen>
      <p className="grad-admin-note">What people see when the link is sent on WhatsApp, Facebook or by message. It’s made for you, and you can choose your own picture, title and text below. The wedding must be published.</p>
      <div className="wed-admin-share" aria-label="Preview of the shared link">
        <div className="wed-admin-share__picture">
          {picture ? <img src={picture.url} alt="" style={slideStyle(picture)} /> : <span>Add a cover picture in the Welcome tab, or upload one below</span>}
        </div>
        <div className="wed-admin-share__words">
          <strong>{draft.shareTitle.trim() || defaults.title}</strong>
          <p>{draft.shareText.trim() || defaults.text}</p>
          <small>{link}</small>
        </div>
      </div>
      <SharePicture galleryId={galleryId} chosen={draft.sharePicture} covers={covers} onChange={(sharePicture) => onChange({ sharePicture })} onPick={onPick} onStored={onStored} onUploadingChange={onUploadingChange} />
      <Field label="Preview title (optional)" hint="Leave it empty to use the couple’s names.">
        <Input value={draft.shareTitle} onChange={(v) => onChange({ shareTitle: v })} maxLength={90} placeholder={defaults.title} />
      </Field>
      <Field label="Preview text (optional)" hint="One or two short sentences. Leave it empty to use the date, venue and welcome message.">
        <Input value={draft.shareText} onChange={(v) => onChange({ shareText: v })} maxLength={200} placeholder={defaults.text} />
      </Field>
      <p className="grad-admin-note">WhatsApp remembers a preview for a while, so a link you sent before may keep its old one.</p>
    </Section>
  );
}
