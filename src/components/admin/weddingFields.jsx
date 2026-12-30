// Small form pieces shared by the two wedding editors.
import RichText from './RichText';
import { DEFAULT_HEADINGS } from '../../utils/weddings';

export function Field({ label, hint, children }) {
  return (
    <div className="admin-field">
      <label className="admin-field__label">{label}</label>
      {children}
      {hint && <span className="admin-field__hint">{hint}</span>}
    </div>
  );
}

export const Input = ({ value, onChange, ...rest }) => (
  <input className="admin-field__input" value={value ?? ''} onChange={(e) => onChange(e.target.value)} {...rest} />
);
/** The heading guests see above one part of the page. */
export const HeadingField = ({ name, label = 'Heading (optional)', draft: { headings }, onChange }) => (
  <Field label={label} hint={`Leave it empty to show “${DEFAULT_HEADINGS[name]}”.`}>
    <Input value={headings[name]} onChange={(v) => onChange({ headings: { ...headings, [name]: v } })} placeholder={DEFAULT_HEADINGS[name]} />
  </Field>
);
/** Makes a one-line detail bold on the page. */
export const BoldToggle = ({ on, onChange, name }) => (
  <button type="button" className={`rich-text__btn wed-admin-bold${on ? ' is-on' : ''}`} aria-pressed={on} aria-label={`Show the ${name} in bold`} title={`Show the ${name} in bold`} onClick={() => onChange(!on)}><b>B</b></button>
);
/** Written text with formatting. `limit` says how much room is left: longer text would be cut off. */
export const Area = ({ value, limit, ...rest }) => {
  const used = (value ?? '').length;
  return (
    <>
      <RichText value={value} {...rest} />
      {limit && used > limit * 0.8 && (
        <span className={`wed-admin-limit${used > limit ? ' is-over' : ''}`} role="status">
          {used > limit ? `Too long: the last ${used - limit} characters will not be saved. Please shorten it.` : `${used} of ${limit} characters`}
        </span>
      )}
    </>
  );
};

export const VISIBILITY_OPTIONS = [
  ['public', 'Public — anyone can see the event details, photos and videos'],
  ['details', 'Event details public — photos and videos need the password'],
  ['private', 'Private — everything needs the password'],
];

export const VisibilityField = ({ value, onChange }) => (
  <Field label="Who can see this wedding?" hint="Downloading the original files always needs the password.">
    <select className="admin-field__input" value={value} onChange={(e) => onChange(e.target.value)}>
      {VISIBILITY_OPTIONS.map(([key, text]) => <option key={key} value={key}>{text}</option>)}
    </select>
  </Field>
);

export function GalleryStatus({ gallery }) {
  const [text, live] = !gallery.published
    ? ['Draft', false]
    : gallery.accessEnabled ? ['Published', true] : ['Access revoked', false];
  return <span className={`admin-status-pill admin-status-pill--${live ? 'live' : 'draft'}`}>{text}</span>;
}

const PASSWORD_WORDS = ['gold', 'rose', 'lily', 'pearl', 'dance', 'honey', 'velvet', 'sunset', 'garden', 'candle', 'silver', 'jasmine', 'ribbon', 'melody', 'cocoa', 'palm'];

/** Easy to read out at a reception, random enough to resist guessing. */
export function suggestPassword() {
  const [a, b, n] = crypto.getRandomValues(new Uint32Array(3));
  return `${PASSWORD_WORDS[a % PASSWORD_WORDS.length]}-${PASSWORD_WORDS[b % PASSWORD_WORDS.length]}-${1000 + (n % 9000)}`;
}
