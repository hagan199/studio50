import { useRef, useState } from 'react';
import { Section } from './AdminSection';
import { Area, Field, HeadingField, Input } from './weddingFields';
import { moveItem, newId } from '../../utils/media';
import { uploadErrorMessage } from '../../utils/imageUpload';
import { WEDDING_ACCEPT, uploadContactPhoto } from '../../utils/weddingUpload';
import { whatsappNumber } from '../../utils/weddings';

function ContactPhoto({ galleryId, contact, onPatch, onUploadingChange }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const input = useRef(null);

  const upload = async (file) => {
    setBusy(true);
    onUploadingChange(true);
    setError('');
    try {
      onPatch(await uploadContactPhoto(galleryId, file));
    } catch (err) {
      setError(uploadErrorMessage(err));
    } finally {
      setBusy(false);
      onUploadingChange(false);
    }
  };

  return (
    <Field label="Photo" hint="A clear picture of their face looks best.">
      <div className="wed-admin-contact-photo">
        {contact.photoUrl ? <img src={contact.photoUrl} alt={contact.name} /> : <span aria-hidden="true" />}
        <button type="button" className="admin-btn admin-btn--secondary" disabled={busy} onClick={() => input.current?.click()}>
          {busy ? 'Uploading…' : contact.photoUrl ? 'Replace photo' : 'Upload photo'}
        </button>
        {contact.photoUrl && <button type="button" className="admin-btn admin-btn--danger" disabled={busy} onClick={() => onPatch({ photo: '', photoUrl: '' })}>Remove photo</button>}
      </div>
      {error && <div className="admin-alert admin-alert--error">{error}</div>}
      <input ref={input} type="file" accept={WEDDING_ACCEPT} hidden onChange={(e) => {
        const [file] = e.target.files;
        e.target.value = '';
        if (file) upload(file);
      }} />
    </Field>
  );
}

/** The people guests reply to, shown in the RSVP section of the page. */
export default function WeddingContactsEditor({ galleryId, draft, onChange, onPatchContact, onUploadingChange }) {
  const { contacts } = draft;
  return (
    <Section title="RSVP Contacts" count={contacts.length} defaultOpen>
      <p className="grad-admin-note">The people guests can call or message to say they are coming. Their names and numbers are visible to everyone who can see the event details, so ask them first.</p>
      <HeadingField name="rsvp" draft={draft} onChange={onChange} />
      <Field label="RSVP message (optional)" hint="Shown above the contacts.">
        <Area limit={1000} value={draft.rsvpNote} onChange={(v) => onChange({ rsvpNote: v })} placeholder="e.g. Kindly reply by 1 December so we can save you a seat." />
      </Field>
      {contacts.map((c, i) => {
        const set = (key) => (value) => onPatchContact(c.id, { [key]: value });
        const typed = c.whatsapp || c.phone;
        const number = whatsappNumber(typed);
        return (
          <div key={c.id} className="admin-item-card">
            <div className="admin-item-card__header">
              <span className="admin-item-card__title">{c.name || `Contact ${i + 1}`}</span>
              <div className="wed-admin-row">
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === 0} onClick={() => onChange({ contacts: moveItem(contacts, i, -1) })} aria-label="Move up">↑</button>
                <button type="button" className="admin-btn admin-btn--sm" disabled={i === contacts.length - 1} onClick={() => onChange({ contacts: moveItem(contacts, i, 1) })} aria-label="Move down">↓</button>
                <button type="button" className="admin-btn admin-btn--sm admin-btn--danger" onClick={() => onChange({ contacts: contacts.filter((x) => x.id !== c.id) })}>Remove</button>
              </div>
            </div>
            <ContactPhoto galleryId={galleryId} contact={c} onPatch={(changes) => onPatchContact(c.id, changes)} onUploadingChange={onUploadingChange} />
            <div className="admin-grid-2">
              <Field label="Contact name"><Input value={c.name} onChange={set('name')} placeholder="e.g. Ama Mensah" /></Field>
              <Field label="Role (optional)"><Input value={c.role} onChange={set('role')} placeholder="e.g. Bride’s sister" /></Field>
              <Field label="Phone number"><Input type="tel" value={c.phone} onChange={set('phone')} placeholder="e.g. 050 134 5492" /></Field>
              <Field label="WhatsApp number" hint="Leave empty if it is the same as the phone number."><Input type="tel" value={c.whatsapp} onChange={set('whatsapp')} /></Field>
              <Field label="Email (optional)"><Input type="email" value={c.email} onChange={set('email')} /></Field>
            </div>
            {typed && (number
              ? <p className="grad-admin-note">The WhatsApp button opens a chat with +{number}. <a href={`https://wa.me/${number}`} target="_blank" rel="noopener noreferrer">Test it ↗</a></p>
              : <div className="admin-alert admin-alert--warning">This doesn’t look like a complete number, so there will be no WhatsApp button. Outside Ghana, start with + and the country code.</div>)}
          </div>
        );
      })}
      <button type="button" className="admin-btn admin-btn--secondary" onClick={() => onChange({ contacts: [...contacts, { id: newId('contact'), name: '', role: '', phone: '', whatsapp: '', email: '', photo: '', photoUrl: '' }] })}>+ Add contact</button>
    </Section>
  );
}
