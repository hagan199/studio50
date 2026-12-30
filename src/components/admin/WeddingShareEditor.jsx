import { Section } from './AdminSection';
import { Field, Input } from './weddingFields';
import { slideStyle } from '../../utils/coverSlides';

/** How the couple's link looks in a WhatsApp chat, and the words in it. */
export default function WeddingShareEditor({ draft, defaults, link, onChange }) {
  const picture = draft.covers.find((c) => !c.video);
  return (
    <Section title="Link Preview" defaultOpen>
      <p className="grad-admin-note">What people see when the link is sent on WhatsApp, Facebook or by message. It’s made for you from the names, date, venue, welcome message and first cover picture. The wedding must be published.</p>
      <div className="wed-admin-share" aria-label="Preview of the shared link">
        <div className="wed-admin-share__picture">
          {picture ? <img src={picture.url} alt="" style={slideStyle(picture)} /> : <span>Add a cover picture in the Welcome tab</span>}
        </div>
        <div className="wed-admin-share__words">
          <strong>{draft.shareTitle.trim() || defaults.title}</strong>
          <p>{draft.shareText.trim() || defaults.text}</p>
          <small>{link}</small>
        </div>
      </div>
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
